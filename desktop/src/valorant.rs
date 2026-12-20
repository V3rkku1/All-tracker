// Live Valorant via the Riot Client's local API (same one the client UI uses).
// Presence gives map, queue and round score. The lobby (all players, agents, levels) comes from Riot's
// pregame/core-game endpoints with the tokens the local client hands out. Riot exposes no live K/D.
// Kept light so games don't notice: one local call per poll in menus, remote calls only when the match changes
// (every poll during agent select, since picks change), 15s back-off while the Riot Client is closed.
use base64::Engine;
use serde_json::{json, Value};
use std::{collections::HashMap, thread, time::Duration};

const PLATFORM: &str = "ew0KCSJwbGF0Zm9ybVR5cGUiOiAiUEMiLA0KCSJwbGF0Zm9ybU9TIjogIldpbmRvd3MiLA0KCSJwbGF0Zm9ybU9TVmVyc2lvbiI6ICIxMC4wLjE5MDQyLjEuMjU2LjY0Yml0IiwNCgkicGxhdGZvcm1DaGlwc2V0IjogIlVua25vd24iDQp9";

fn lockfile() -> Option<(String, String)> {
    let p = std::path::Path::new(&std::env::var_os("LOCALAPPDATA")?).join(r"Riot Games\Riot Client\Config\lockfile");
    // name:pid:port:password:protocol
    let s = std::fs::read_to_string(p).ok()?;
    let f: Vec<_> = s.split(':').collect();
    Some((f.get(2)?.to_string(), f.get(3)?.to_string()))
}

/// One Riot Client run: port + password from the lockfile, plus what never changes while it runs.
struct Client {
    lock: (String, String),
    auth: String,
    puuid: String,
    riot_id: String,
    region: String,
    shard: String,
    version: String,
}

impl Client {
    fn new(local: &ureq::Agent, lock: (String, String)) -> Option<Self> {
        let auth = format!("Basic {}", base64::engine::general_purpose::STANDARD.encode(format!("riot:{}", lock.1)));
        let mut c = Client { lock, auth, puuid: String::new(), riot_id: String::new(), region: String::new(), shard: String::new(), version: String::new() };
        let s = c.get(local, "/chat/v1/session")?;
        c.puuid = s["puuid"].as_str()?.to_string();
        if let (Some(n), Some(t)) = (s["game_name"].as_str(), s["game_tag"].as_str()) { c.riot_id = format!("{n}#{t}"); }
        // Region from Valorant's launch args (-ares-deployment=eu); missing until Valorant itself starts.
        if let Some(s) = c.get(local, "/product-session/v1/external-sessions").and_then(|v| v.as_object()?.values().find(|s| s["productId"] == "valorant").cloned()) {
            c.version = s["version"].as_str().unwrap_or("").to_string();
            let args = s["launchConfiguration"]["arguments"].as_array().cloned().unwrap_or_default();
            c.region = args.iter().filter_map(|a| a.as_str()?.strip_prefix("-ares-deployment=")).next().unwrap_or("").to_string();
            c.shard = match c.region.as_str() { "latam" | "br" => "na".into(), r => r.into() };
        }
        Some(c)
    }
    fn get(&self, local: &ureq::Agent, path: &str) -> Option<Value> {
        local.get(format!("https://127.0.0.1:{}{path}", self.lock.0)).header("Authorization", &self.auth).call().ok()?.body_mut().read_json().ok()
    }
    fn presence(&self, local: &ureq::Agent) -> Option<Value> {
        let pres = self.get(local, "/chat/v4/presences")?;
        let me = pres["presences"].as_array()?.iter().find(|p| p["puuid"] == self.puuid.as_str() && p["product"] == "valorant")?;
        let raw = base64::engine::general_purpose::STANDARD.decode(me["private"].as_str()?).ok()?;
        serde_json::from_slice(&raw).ok()
    }
}

/// Remote Riot calls with the client's own tokens (verified TLS, unlike the local self-signed API).
struct Riot<'a> {
    web: &'a ureq::Agent,
    access: String,
    ent: String,
    c: &'a Client,
}

impl Riot<'_> {
    fn h<B>(&self, r: ureq::RequestBuilder<B>) -> ureq::RequestBuilder<B> {
        r.header("Authorization", format!("Bearer {}", self.access)).header("X-Riot-Entitlements-JWT", &self.ent)
            .header("X-Riot-ClientPlatform", PLATFORM).header("X-Riot-ClientVersion", &self.c.version)
    }
    fn post(&self, url: &str, body: &Value) -> Option<Value> {
        self.h(self.web.post(url)).send_json(body).ok()?.body_mut().read_json().ok()
    }
    fn call(&self, url: &str, body: Option<&Value>) -> Option<Value> {
        let r = match body { Some(b) => self.h(self.web.put(url)).send_json(b), None => self.h(self.web.get(url)).call() };
        r.ok()?.body_mut().read_json().ok()
    }
    fn glz(&self, path: &str) -> Option<Value> {
        self.call(&format!("https://glz-{}-1.{}.a.pvp.net{path}", self.c.region, self.c.shard), None)
    }
}

/// Players in your agent select (your team only, Riot hides the enemy) or match (both teams).
fn lobby(local: &ureq::Agent, web: &ureq::Agent, c: &Client, state: &str, mid: &mut String, names: &mut HashMap<String, String>) -> Option<Value> {
    if c.region.is_empty() { return None; }
    let t = c.get(local, "/entitlements/v1/token")?;
    let r = Riot { web, access: t["accessToken"].as_str()?.into(), ent: t["token"].as_str()?.into(), c };
    let kind = if state == "PREGAME" { "pregame" } else { "core-game" };
    if mid.is_empty() { *mid = r.glz(&format!("/{kind}/v1/players/{}", c.puuid))?["MatchID"].as_str()?.to_string(); }
    let m = r.glz(&format!("/{kind}/v1/matches/{mid}"))?;
    let ps = if kind == "pregame" { m["AllyTeam"]["Players"].clone() } else { m["Players"].clone() };
    let ps = ps.as_array()?;
    // Names once per player per app run. Streamer-mode (incognito) names are never fetched or shown.
    let want: Vec<&str> = ps.iter().filter(|p| p["PlayerIdentity"]["Incognito"] != true || p["Subject"] == c.puuid.as_str()).filter_map(|p| p["Subject"].as_str()).filter(|s| !names.contains_key(*s)).collect();
    if !want.is_empty() {
        for n in r.call(&format!("https://pd.{}.a.pvp.net/name-service/v2/players", c.shard), Some(&json!(want))).and_then(|v| v.as_array().cloned()).unwrap_or_default() {
            if let (Some(s), Some(g), Some(t)) = (n["Subject"].as_str(), n["GameName"].as_str(), n["TagLine"].as_str()) { names.insert(s.into(), format!("{g}#{t}")); }
        }
    }
    // Party per player from presences (the chat server shares them for players in your game) to mark premades.
    let parties: HashMap<String, String> = c.get(local, "/chat/v4/presences").and_then(|v| v["presences"].as_array().cloned()).unwrap_or_default().iter()
        .filter(|p| p["product"] == "valorant")
        .filter_map(|p| {
            let v: Value = serde_json::from_slice(&base64::engine::general_purpose::STANDARD.decode(p["private"].as_str()?).ok()?).ok()?;
            let party = v["partyId"].as_str().or(v["partyPresenceData"]["partyId"].as_str()).filter(|s| !s.is_empty())?;
            Some((p["puuid"].as_str()?.to_string(), party.to_string()))
        })
        .collect();
    let my_team = if kind == "pregame" { m["AllyTeam"]["TeamID"].clone() } else { ps.iter().find(|p| p["Subject"] == c.puuid.as_str()).map_or(Value::Null, |p| p["TeamID"].clone()) };
    Some(json!({
        "state": state, "region": c.region,
        "players": ps.iter().map(|p| {
            let s = p["Subject"].as_str().unwrap_or("");
            let id = &p["PlayerIdentity"];
            json!({
                "puuid": s, "me": s == c.puuid, "party": parties.get(s), "ally": kind == "pregame" || p["TeamID"] == my_team,
                "agent": p["CharacterID"], "lock": p["CharacterSelectionState"],
                "level": if id["HideAccountLevel"] == true { Value::Null } else { id["AccountLevel"].clone() },
                // Cache may hold a name from a match where they weren't incognito: never show it now.
                "name": if id["Incognito"] == true && s != c.puuid { None } else { names.get(s) },
            })
        }).collect::<Vec<_>>(),
    }))
}

/// Local client uses a self-signed cert on 127.0.0.1 only.
/// Riot ID signed in to the Riot Client right now.
pub fn riot_id() -> Option<String> {
    Client::new(&local_agent(), lockfile()?).map(|c| c.riot_id).filter(|id| !id.is_empty())
}

fn local_agent() -> ureq::Agent {
    ureq::Agent::config_builder()
        .tls_config(ureq::tls::TlsConfig::builder().provider(ureq::tls::TlsProvider::NativeTls).disable_verification(true).build())
        .timeout_global(Some(Duration::from_secs(3)))
        .build()
        .into()
}

/// Today's daily shop and night market of the account signed in to the Riot Client. Valorant need not run:
/// without it, region comes from the app's settings and the client version from valorant-api.com.
const SKIN_T: &str = "e7c63390-eda7-46e0-bb7a-a6abdacd2433";
// Accessory entitlement types (same ids as ACC_T in app.js).
const ACC_T: [(&str, &str); 4] = [("dd3bf334-87f3-40bd-b043-682a57a8dc3a", "buddy"), ("3f296c07-64c3-494c-923b-fe692a4fa1bd", "card"), ("d5f120f8-ff8c-4aac-92ea-f2b5acbe9475", "spray"), ("de7caa6b-adf7-4588-bbd1-143831e786c6", "title")];
const VP: &str = "85ad13f7-3d1b-5128-9eb2-7cd8ee0b5741";
/// The signed-in Riot Client with the region filled in (from Valorant, else the app's setting) and its remote tokens.
fn session(region: &str) -> Result<(Client, String, String), &'static str> {
    let local = local_agent();
    let mut c = lockfile().and_then(|l| Client::new(&local, l)).ok_or("Open the Riot Client and sign in")?;
    if c.region.is_empty() {
        // Region goes into a host name: only Riot's known regions.
        if !["eu", "na", "ap", "kr", "latam", "br"].contains(&region) { return Err("Pick your Valorant region in Settings"); }
        c.region = region.into();
        c.shard = match region { "latam" | "br" => "na".into(), r => r.into() };
    }
    if c.version.is_empty() {
        let v: Value = crate::http().get("https://valorant-api.com/v1/version").call().ok().and_then(|mut r| r.body_mut().read_json().ok()).unwrap_or_default();
        c.version = v["data"]["riotClientVersion"].as_str().unwrap_or("").into();
    }
    let t = c.get(&local, "/entitlements/v1/token").ok_or("Riot Client gave no token")?;
    let (Some(access), Some(ent)) = (t["accessToken"].as_str(), t["token"].as_str()) else { return Err("Riot Client gave no token") };
    Ok((c, access.into(), ent.into()))
}

/// Battle pass and agent contract progress, missions and equipped loadout of the signed-in account.
pub fn account(region: &str) -> Result<Value, &'static str> {
    let (c, access, ent) = session(region)?;
    let r = Riot { web: &crate::http(), access, ent, c: &c };
    let pd = format!("https://pd.{}.a.pvp.net", c.shard);
    let contracts = r.call(&format!("{pd}/contracts/v1/contracts/{}", c.puuid), None).ok_or("Riot did not answer: try again")?;
    let loadout = r.call(&format!("{pd}/personalization/v2/players/{}/playerloadout", c.puuid), None).unwrap_or_default();
    Ok(json!({ "account": c.riot_id, "contracts": contracts, "loadout": loadout }))
}

pub fn shop(region: &str) -> Result<Value, &'static str> {
    let (c, access, ent) = session(region)?;
    let r = Riot { web: &crate::http(), access, ent, c: &c };
    let s = r.post(&format!("https://pd.{}.a.pvp.net/store/v3/storefront/{}", c.shard, c.puuid), &json!({})).ok_or("Riot store did not answer: check your region in Settings, or try again")?;
    let wallet = r.call(&format!("https://pd.{}.a.pvp.net/store/v1/wallet/{}", c.shard, c.puuid), None).map_or(Value::Null, |w| w["Balances"].clone());
    // Every store item's VP price (skin base level, buddy, card, spray... id -> VP) and what this account owns per item type.
    let pd = format!("https://pd.{}.a.pvp.net/store/v1", c.shard);
    let offers = r.call(&format!("{pd}/offers/"), None).unwrap_or_default();
    let prices: serde_json::Map<String, Value> = offers["Offers"].as_array().into_iter().flatten()
        .filter_map(|o| Some((o["Rewards"][0]["ItemID"].as_str()?.to_lowercase(), o["Cost"][VP].clone())))
        .collect();
    let ids = |t: &str| -> Vec<Value> {
        r.call(&format!("{pd}/entitlements/{}/{t}", c.puuid), None)
            .map(|e| e["Entitlements"].as_array().into_iter().flatten().filter_map(|x| Some(x["ItemID"].as_str()?.to_lowercase().into())).collect())
            .unwrap_or_default()
    };
    let items: serde_json::Map<String, Value> = ACC_T.iter().map(|(t, n)| (n.to_string(), ids(t).into())).collect();
    Ok(json!({ "account": c.riot_id, "skins": s["SkinsPanelLayout"], "night": s["BonusStore"], "bundles": s["FeaturedBundle"]["Bundles"], "wallet": wallet, "prices": prices, "owned": ids(SKIN_T), "items": items }))
}

/// Your party in the menus, from the local chat presences (they carry party id, name and level): no Riot web calls.
fn party(local: &ureq::Agent, c: &Client) -> Option<Value> {
    let pres = c.get(local, "/chat/v4/presences")?;
    let ps: Vec<(&Value, Value)> = pres["presences"].as_array()?.iter().filter(|p| p["product"] == "valorant")
        .filter_map(|p| Some((p, serde_json::from_slice(&base64::engine::general_purpose::STANDARD.decode(p["private"].as_str()?).ok()?).ok()?))).collect();
    let pid = |v: &Value| v["partyId"].as_str().or(v["partyPresenceData"]["partyId"].as_str()).filter(|s| !s.is_empty()).map(String::from);
    let mine = ps.iter().find(|(p, _)| p["puuid"] == c.puuid.as_str()).and_then(|(_, v)| pid(v))?;
    let members: Vec<Value> = ps.iter().filter(|(_, v)| pid(v).as_deref() == Some(mine.as_str())).map(|(p, v)| {
        let name = format!("{}#{}", p["game_name"].as_str().unwrap_or(""), p["game_tag"].as_str().unwrap_or(""));
        json!({ "puuid": p["puuid"], "me": p["puuid"] == c.puuid.as_str(), "party": mine, "ally": true, "name": if name.len() > 1 { Some(name) } else { None },
            "level": v["accountLevel"].as_i64().or(v["playerPresenceData"]["accountLevel"].as_i64()) })
    }).collect();
    (members.len() > 1).then(|| json!({ "state": "MENUS", "region": c.region, "players": members }))
}

/// Polls every 5s while Valorant runs (15s otherwise) and calls `send` with `valLive(presence, lobby)` (null when not in Valorant) on change, and `valMe(riotId, region)`.
pub fn watch(send: impl Fn(String) + Send + 'static) {
    thread::spawn(move || {
        let local = local_agent();
        let web = crate::http();
        let (mut client, mut last, mut names) = (None::<Client>, String::new(), HashMap::new());
        let (mut seen, mut mid, mut lob, mut fails) = (String::new(), String::new(), Value::Null, 0);
        loop {
            let lock = lockfile();
            if client.as_ref().is_some_and(|c| Some(&c.lock) != lock.as_ref() || c.region.is_empty()) { client = None; }
            if client.is_none() { client = lock.and_then(|l| Client::new(&local, l)); }
            // No Valorant presence keeps the client: signed in to the Riot Client is enough for valMe and the shop.
            let pres = client.as_ref().and_then(|c| c.presence(&local));
            let in_game = pres.is_some();
            let state = pres.as_ref().and_then(|p| p["matchPresenceData"]["sessionLoopState"].as_str().or(p["sessionLoopState"].as_str())).unwrap_or("MENUS").to_string();
            if state != seen { mid.clear(); lob = Value::Null; seen = state.clone(); fails = 0; }
            // Give up after 3 failed tries per state (e.g. a mode without a lobby) instead of retrying all match.
            if let (Some(c), true) = (&client, fails < 3 && (state == "PREGAME" || (state == "INGAME" && lob.is_null()))) {
                if let Some(l) = lobby(&local, &web, c, &state, &mut mid, &mut names) { lob = l; fails = 0; } else { mid.clear(); fails += 1; }
            }
            // In the menus: your party (2+ players), refreshed every poll as people join and leave.
            if let (Some(c), "MENUS") = (&client, state.as_str()) { lob = party(&local, c).unwrap_or(Value::Null); }
            // Signed-in account, every poll: the page acts once per account and may not be loaded on the first send.
            if let Some(c) = client.as_ref().filter(|c| !c.riot_id.is_empty()) { send(format!("window.valMe&&valMe({},{})", json!(c.riot_id), json!(c.region))); }
            let now = format!("{},{}", pres.map_or("null".into(), |v| v.to_string()), lob);
            if now != last {
                send(format!("window.valLive&&valLive({now})"));
                last = now;
            }
            thread::sleep(Duration::from_secs(if in_game { 5 } else { 15 }));
        }
    });
}
