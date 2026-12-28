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
        // Mid sign-in the client reports empty names: no Riot ID then, never a bare "#".
        if let (Some(n), Some(t)) = (s["game_name"].as_str().filter(|n| !n.is_empty()), s["game_tag"].as_str().filter(|t| !t.is_empty())) { c.riot_id = format!("{n}#{t}"); }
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
    /// Your Valorant presence from the poll's presence list.
    fn presence(&self, pres: &Value) -> Option<Value> {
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
fn lobby(local: &ureq::Agent, web: &ureq::Agent, c: &Client, pres: &Value, state: &str, mid: &mut String, names: &mut HashMap<String, String>) -> Option<Value> {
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
    let parties: HashMap<String, String> = pres["presences"].as_array().into_iter().flatten()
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
                "agent": p["CharacterID"], "lock": p["CharacterSelectionState"], "card": id["PlayerCardID"],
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
    let Some(mut c) = lockfile().and_then(|l| Client::new(&local, l)) else {
        return if web_signed_in() { web_session(region) } else { Err("Open the Riot Client and sign in, or sign in with Riot in Settings") };
    };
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
    let t = c.get(&local, "/entitlements/v1/token").unwrap_or_default();
    match (t["accessToken"].as_str(), t["token"].as_str()) {
        (Some(access), Some(ent)) => Ok((c, access.into(), ent.into())),
        _ if web_signed_in() => web_session(region), // client open but signed out or idle: use the app's own sign-in
        _ => Err("Riot Client gave no token"),
    }
}

/// Battle pass and agent contract progress, missions and equipped loadout of the signed-in account.
pub fn account(region: &str) -> Result<Value, &'static str> {
    let (c, access, ent) = session(region)?;
    let r = Riot { web: &crate::http(), access, ent, c: &c };
    let pd = format!("https://pd.{}.a.pvp.net", c.shard);
    let contracts = r.call(&format!("{pd}/contracts/v1/contracts/{}", c.puuid), None).ok_or("Riot did not answer: try again")?;
    let loadout = r.call(&format!("{pd}/personalization/v2/players/{}/playerloadout", c.puuid), None).unwrap_or_default();
    Ok(json!({ "account": c.riot_id, "puuid": c.puuid, "contracts": contracts, "loadout": loadout }))
}

pub fn shop(region: &str) -> Result<Value, &'static str> {
    let (c, access, ent) = session(region)?;
    let web = crate::http();
    let r = Riot { web: &web, access, ent, c: &c };
    // Every store item's VP price (skin base level, buddy, card, spray... id -> VP) and what this account owns per item type.
    let pd = format!("https://pd.{}.a.pvp.net/store/v1", c.shard);
    let ids = |t: &str| -> Vec<Value> {
        r.call(&format!("{pd}/entitlements/{}/{t}", c.puuid), None)
            .map(|e| e["Entitlements"].as_array().into_iter().flatten().filter_map(|x| Some(x["ItemID"].as_str()?.to_lowercase().into())).collect())
            .unwrap_or_default()
    };
    // The 8 Riot calls don't depend on each other: run them side by side, so the page waits for the slowest one, not the sum.
    let (s, wallet, offers, owned, items) = thread::scope(|sc| {
        let (r, ids, pd, c) = (&r, &ids, &pd, &c);
        let s = sc.spawn(move || r.post(&format!("https://pd.{}.a.pvp.net/store/v3/storefront/{}", c.shard, c.puuid), &json!({})));
        let wallet = sc.spawn(move || r.call(&format!("{pd}/wallet/{}", c.puuid), None));
        let offers = sc.spawn(move || r.call(&format!("{pd}/offers/"), None));
        let owned = sc.spawn(move || ids(SKIN_T));
        let items: Vec<_> = ACC_T.iter().map(|(t, n)| (n, sc.spawn(move || ids(t)))).collect();
        let items: serde_json::Map<String, Value> = items.into_iter().map(|(n, h)| (n.to_string(), h.join().unwrap_or_default().into())).collect();
        (s.join().ok().flatten(), wallet.join().ok().flatten(), offers.join().ok().flatten().unwrap_or_default(), owned.join().unwrap_or_default(), items)
    });
    let s = s.ok_or("Riot store did not answer: check your region in Settings, or try again")?;
    let wallet = wallet.map_or(Value::Null, |w| w["Balances"].clone());
    let prices: serde_json::Map<String, Value> = offers["Offers"].as_array().into_iter().flatten()
        .filter_map(|o| Some((o["Rewards"][0]["ItemID"].as_str()?.to_lowercase(), o["Cost"][VP].clone())))
        .collect();
    Ok(json!({ "account": c.riot_id, "puuid": c.puuid, "skins": s["SkinsPanelLayout"], "night": s["BonusStore"], "bundles": s["FeaturedBundle"]["Bundles"], "wallet": wallet, "prices": prices, "owned": owned, "items": items }))
}

// ---------- Shop without the Riot Client (opt-in, Settings). Riot's own sign-in page runs in an incognito view in the
// app; the password never touches the app. Riot's sign-in cookies are kept, encrypted with Windows' per-user
// encryption (DPAPI: unreadable on another PC or Windows account), and renew a 1-hour token when the shop is asked for.
// skipped: PIN on top of DPAPI, "don't remember me" (user chose option 1 only).
pub const LOGIN_URL: &str = "https://auth.riotgames.com/authorize?redirect_uri=https%3A%2F%2Fplayvalorant.com%2Fopt_in&client_id=play-valorant-web-prod&response_type=token%20id_token&nonce=1&scope=account%20openid";
pub const LOGIN_DONE: &str = "https://playvalorant.com/opt_in";

fn web_file() -> Option<std::path::PathBuf> { Some(std::path::PathBuf::from(std::env::var_os("LOCALAPPDATA")?).join(r"AllTracker\riot-signin.bin")) }
pub fn web_signed_in() -> bool { web_file().is_some_and(|f| f.exists()) }
pub fn web_logout() -> Result<(), &'static str> {
    if let Some(f) = web_file().filter(|f| f.exists()) { std::fs::remove_file(f).map_err(|_| "Could not delete the saved sign-in")?; }
    Ok(())
}

/// Saves Riot's sign-in cookies ("name=value; ..." for auth.riotgames.com) encrypted. Needs `ssid`, the cookie that renews tokens.
pub fn web_save(jar: &str) -> Result<(), &'static str> {
    if !jar.split("; ").any(|c| c.starts_with("ssid=")) { return Err("Riot sign-in did not finish"); }
    let f = web_file().ok_or("no LOCALAPPDATA")?;
    let _ = std::fs::create_dir_all(f.parent().ok_or("bad path")?);
    std::fs::write(f, dpapi(jar.as_bytes(), true).ok_or("Windows could not encrypt the sign-in")?).map_err(|_| "Could not save the sign-in")
}

/// Phone website (site/worker.js): {url, key, s} waiting for the Riot sign-in that follows. Its own sign-in, so the PC's saved one is untouched.
pub static SITE: std::sync::Mutex<Option<Value>> = std::sync::Mutex::new(None);

/// Body {url, key, s}: `del` disconnects the website now, else the next Riot sign-in goes to it. Returns the phone link's QR code.
pub fn site(body: &str, del: bool) -> Result<String, String> {
    let v: Value = serde_json::from_str(body).map_err(|_| "bad request")?;
    let (url, key) = site_target(&v).ok_or("Use the website's address, like https://all-tracker.yourname.workers.dev")?;
    if del { return crate::http().delete(format!("{url}/api/site")).header("X-AT-Key", key).call().map(|_| String::new()).map_err(site_err); }
    let qr = crate::phone::qr_svg(&format!("{url}/#k={key}"));
    if v["qr"] != true { *SITE.lock().unwrap_or_else(|e| e.into_inner()) = Some(v); }
    Ok(qr)
}

/// Only an https origin gets the sign-in: no path, user info or query in the address.
fn site_target(v: &Value) -> Option<(&str, &str)> {
    let (url, key) = (v["url"].as_str()?, v["key"].as_str()?);
    let host = url.strip_prefix("https://")?;
    (host.contains('.') && host.bytes().all(|b| b.is_ascii_alphanumeric() || b".-:".contains(&b)) && key.len() == 64 && key.bytes().all(|b| b.is_ascii_hexdigit())).then_some((url, key))
}

fn site_err(e: ureq::Error) -> String {
    match e {
        ureq::Error::StatusCode(403) => "This website is connected with another key: delete the \"me\" entry in its KV store on Cloudflare, then connect again".into(),
        ureq::Error::StatusCode(404 | 405) => "No All Tracker website at that address, or it is not connected".into(),
        ureq::Error::StatusCode(c) => format!("The website answered HTTP {c}"),
        _ => "The website did not answer: check the address".into(),
    }
}

/// Sends the finished Riot sign-in and the phone's settings to the website.
pub fn site_send(v: &Value, jar: &str) -> Result<(), String> {
    if !jar.split("; ").any(|c| c.starts_with("ssid=")) { return Err("Riot sign-in did not finish".into()); }
    let (url, key) = site_target(v).ok_or("bad address")?;
    crate::http().put(format!("{url}/api/site")).header("X-AT-Key", key).send_json(json!({ "jar": jar, "s": v["s"] })).map(drop).map_err(site_err)
}

#[test]
fn site_addresses() {
    let ok = |u: &str| site_target(&json!({ "url": u, "key": "a".repeat(64) })).is_some();
    assert!(ok("https://all-tracker.me.workers.dev"));
    for bad in ["http://a.workers.dev", "https://a.dev/x", "https://a.dev@evil.com", "https://a.dev?x", "https://localhost", ""] { assert!(!ok(bad), "{bad}"); }
    assert!(site_target(&json!({ "url": "https://a.dev", "key": "short" })).is_none());
}

/// Cookie jar with cookies from `set-cookie` headers replacing ones of the same name (Riot rotates ssid).
fn merge_cookies(jar: &str, set: &[&str]) -> String {
    let mut all: Vec<(String, String)> = jar.split("; ").filter_map(|c| c.split_once('=')).map(|(k, v)| (k.into(), v.into())).collect();
    for c in set {
        if let Some((k, v)) = c.split(';').next().and_then(|kv| kv.trim().split_once('=')) {
            match all.iter_mut().find(|x| x.0 == k) { Some(x) => x.1 = v.into(), None => all.push((k.into(), v.into())) }
        }
    }
    all.iter().map(|(k, v)| format!("{k}={v}")).collect::<Vec<_>>().join("; ")
}

fn web_session(region: &str) -> Result<(Client, String, String), &'static str> {
    const EXPIRED: &str = "Riot sign-in expired: sign in again in Settings";
    let jar = String::from_utf8(web_file().and_then(|f| std::fs::read(f).ok()).and_then(|b| dpapi(&b, false)).ok_or(EXPIRED)?).map_err(|_| EXPIRED)?;
    // Riot answers the sign-in URL with a redirect carrying fresh tokens while the cookies are valid.
    let noredir: ureq::Agent = ureq::Agent::config_builder()
        .tls_config(ureq::tls::TlsConfig::builder().provider(ureq::tls::TlsProvider::NativeTls).root_certs(ureq::tls::RootCerts::PlatformVerifier).build())
        .max_redirects(0).http_status_as_error(false).timeout_global(Some(Duration::from_secs(15))).build().into();
    let r = noredir.get(LOGIN_URL).header("Cookie", &jar).call().map_err(|_| "Riot sign-in did not answer: try again")?;
    let set: Vec<&str> = r.headers().get_all("set-cookie").iter().filter_map(|v| v.to_str().ok()).collect();
    if !set.is_empty() { let _ = web_save(&merge_cookies(&jar, &set)); }
    let loc = r.headers().get("location").and_then(|v| v.to_str().ok()).unwrap_or("");
    let frag = loc.strip_prefix(LOGIN_DONE).and_then(|l| l.split_once('#')).ok_or(EXPIRED)?.1;
    let q = |k: &str| frag.split('&').find_map(|p| p.strip_prefix(&format!("{k}="))).map(String::from);
    let (access, id_token) = (q("access_token").ok_or(EXPIRED)?, q("id_token").unwrap_or_default());
    let web = crate::http();
    let bearer = format!("Bearer {access}");
    let ent = web.post("https://entitlements.auth.riotgames.com/api/token/v1").header("Authorization", &bearer).send_json(json!({})).ok()
        .and_then(|mut r| r.body_mut().read_json::<Value>().ok()).and_then(|v| v["entitlements_token"].as_str().map(String::from)).ok_or("Riot gave no entitlement token: try again")?;
    let me: Value = web.get("https://auth.riotgames.com/userinfo").header("Authorization", &bearer).call().ok().and_then(|mut r| r.body_mut().read_json().ok()).ok_or("Riot gave no account info: try again")?;
    let geo: Value = web.put("https://riot-geo.pas.si.riotgames.com/pas/v1/product/valorant").header("Authorization", &bearer).send_json(json!({ "id_token": id_token })).ok()
        .and_then(|mut r| r.body_mut().read_json().ok()).unwrap_or_default();
    // Region goes into a host name: only Riot's known regions.
    let reg = geo["affinities"]["live"].as_str().unwrap_or(region).to_string();
    if !["eu", "na", "ap", "kr", "latam", "br"].contains(&reg.as_str()) { return Err("Pick your Valorant region in Settings"); }
    let v: Value = web.get("https://valorant-api.com/v1/version").call().ok().and_then(|mut r| r.body_mut().read_json().ok()).unwrap_or_default();
    let riot_id = match (me["acct"]["game_name"].as_str(), me["acct"]["tag_line"].as_str()) { (Some(n), Some(t)) if !n.is_empty() && !t.is_empty() => format!("{n}#{t}"), _ => String::new() };
    let c = Client { lock: Default::default(), auth: String::new(), puuid: me["sub"].as_str().ok_or("Riot gave no account info: try again")?.into(), riot_id,
        shard: match reg.as_str() { "latam" | "br" => "na".into(), r => r.into() }, region: reg, version: v["data"]["riotClientVersion"].as_str().unwrap_or("").into() };
    Ok((c, access, ent))
}

/// Windows per-user encryption (DPAPI). None off Windows: the saved sign-in is a Windows-only feature.
#[cfg(windows)]
fn dpapi(data: &[u8], protect: bool) -> Option<Vec<u8>> {
    use windows::Win32::{Foundation::{LocalFree, HLOCAL}, Security::Cryptography::*};
    let inp = CRYPT_INTEGER_BLOB { cbData: data.len() as u32, pbData: data.as_ptr() as *mut u8 };
    let mut out = CRYPT_INTEGER_BLOB::default();
    unsafe {
        if protect { CryptProtectData(&inp, windows::core::w!("All Tracker Riot sign-in"), None, None, None, CRYPTPROTECT_UI_FORBIDDEN, &mut out).ok()? }
        else { CryptUnprotectData(&inp, None, None, None, None, CRYPTPROTECT_UI_FORBIDDEN, &mut out).ok()? }
        let v = std::slice::from_raw_parts(out.pbData, out.cbData as usize).to_vec();
        LocalFree(Some(HLOCAL(out.pbData as _)));
        Some(v)
    }
}
#[cfg(not(windows))]
fn dpapi(_: &[u8], _: bool) -> Option<Vec<u8>> { None }

#[test]
fn cookie_merge() {
    assert_eq!(merge_cookies("ssid=a; clid=x", &["ssid=b; Path=/; HttpOnly", "tdid=t; Secure"]), "ssid=b; clid=x; tdid=t");
}

/// Your party in the menus, from the local chat presences (they carry party id, name and level): no Riot web calls.
fn party(c: &Client, pres: &Value) -> Option<Value> {
    let ps: Vec<(&Value, Value)> = pres["presences"].as_array()?.iter().filter(|p| p["product"] == "valorant")
        .filter_map(|p| Some((p, serde_json::from_slice(&base64::engine::general_purpose::STANDARD.decode(p["private"].as_str()?).ok()?).ok()?))).collect();
    let pid = |v: &Value| v["partyId"].as_str().or(v["partyPresenceData"]["partyId"].as_str()).filter(|s| !s.is_empty()).map(String::from);
    let mine = ps.iter().find(|(p, _)| p["puuid"] == c.puuid.as_str()).and_then(|(_, v)| pid(v))?;
    let members: Vec<Value> = ps.iter().filter(|(_, v)| pid(v).as_deref() == Some(mine.as_str())).map(|(p, v)| {
        let name = format!("{}#{}", p["game_name"].as_str().unwrap_or(""), p["game_tag"].as_str().unwrap_or(""));
        json!({ "puuid": p["puuid"], "me": p["puuid"] == c.puuid.as_str(), "party": mine, "ally": true, "name": if name.len() > 1 { Some(name) } else { None },
            "level": v["accountLevel"].as_i64().or(v["playerPresenceData"]["accountLevel"].as_i64()),
            "card": v["playerCardId"].as_str().or(v["playerPresenceData"]["playerCardId"].as_str()) })
    }).collect();
    (members.len() > 1).then(|| json!({ "state": "MENUS", "region": c.region, "players": members }))
}

/// Polls every 2s in a match, 5s elsewhere in Valorant (15s otherwise) and calls `send` with `valLive(presence, lobby)` (null when not in Valorant) on change, and `valMe(riotId, region)`.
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
            // One presence list per poll, shared by your presence, the lobby's parties and your menu party.
            let all = client.as_ref().and_then(|c| c.get(&local, "/chat/v4/presences")).unwrap_or_default();
            let pres = client.as_ref().and_then(|c| c.presence(&all));
            let in_game = pres.is_some();
            let state = pres.as_ref().and_then(|p| p["matchPresenceData"]["sessionLoopState"].as_str().or(p["sessionLoopState"].as_str())).unwrap_or("MENUS").to_string();
            if state != seen { mid.clear(); lob = Value::Null; seen = state.clone(); fails = 0; }
            // Give up after 3 failed tries per state (e.g. a mode without a lobby) instead of retrying all match.
            if let (Some(c), true) = (&client, fails < 3 && (state == "PREGAME" || (state == "INGAME" && lob.is_null()))) {
                if let Some(l) = lobby(&local, &web, c, &all, &state, &mut mid, &mut names) { lob = l; fails = 0; } else { mid.clear(); fails += 1; }
            }
            // In the menus: your party (2+ players), refreshed every poll as people join and leave.
            if let (Some(c), "MENUS") = (&client, state.as_str()) { lob = party(c, &all).unwrap_or(Value::Null); }
            // Signed-in account, every poll: the page acts once per account and may not be loaded on the first send.
            if let Some(c) = client.as_ref().filter(|c| !c.riot_id.is_empty()) { send(format!("window.valMe&&valMe({},{},{})", json!(c.riot_id), json!(c.region), json!(c.puuid))); }
            let now = format!("{},{}", pres.map_or("null".into(), |v| v.to_string()), lob);
            if now != last {
                send(format!("window.valLive&&valLive({now})"));
                last = now;
            }
            // In a match only one local call per poll (the lobby is fetched once): 2s keeps the score fresh. Agent select calls Riot: 5s.
            thread::sleep(Duration::from_secs(if state == "INGAME" { 2 } else if in_game { 5 } else { 15 }));
        }
    });
}
