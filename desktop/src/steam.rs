// Steam names, avatars and VAC flags from the public profile XML (no API key needed).
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::Mutex;

static CACHE: Mutex<Option<HashMap<String, Value>>> = Mutex::new(None);

fn tag<'a>(xml: &'a str, t: &str) -> Option<&'a str> {
    let s = xml.find(&format!("<{t}>"))? + t.len() + 2;
    let v = &xml[s..s + xml[s..].find(&format!("</{t}>"))?];
    Some(v.strip_prefix("<![CDATA[").and_then(|v| v.strip_suffix("]]>")).unwrap_or(v))
}

fn parse(xml: &str) -> Value {
    json!({ "name": tag(xml, "steamID"), "avatar": tag(xml, "avatarMedium"), "vac": tag(xml, "vacBanned") == Some("1") })
}

/// None: Steam didn't answer (try again next time). Some(Null): Steam answered, no such public profile.
fn fetch(id: &str) -> Option<Value> {
    let x = crate::http().get(format!("https://steamcommunity.com/profiles/{id}?xml=1")).call().ok()?.body_mut().read_to_string().ok()?;
    Some(if x.contains("<steamID64>") { parse(&x) } else { Value::Null })
}

/// Body: JSON array of Steam64 IDs. Returns { id: {name, avatar, vac} | null }, fetched in parallel, cached per run.
pub fn profiles(body: &str) -> Value {
    let ids: Vec<String> = serde_json::from_str::<Vec<String>>(body).unwrap_or_default().into_iter()
        .filter(|i| i.len() == 17 && i.bytes().all(|b| b.is_ascii_digit())).take(24).collect();
    let missing: Vec<String> = { let c = CACHE.lock().unwrap(); ids.iter().filter(|i| !c.as_ref().is_some_and(|c| c.contains_key(*i))).cloned().collect() };
    let got: Vec<(String, Value)> = missing.into_iter().map(|i| std::thread::spawn(move || { let v = fetch(&i); v.map(|v| (i, v)) })).collect::<Vec<_>>()
        .into_iter().filter_map(|h| h.join().ok().flatten()).collect();
    let mut c = CACHE.lock().unwrap();
    let c = c.get_or_insert_with(HashMap::new);
    c.extend(got);
    Value::Object(ids.into_iter().map(|i| { let v = c.get(&i).cloned().unwrap_or(Value::Null); (i, v) }).collect())
}

// CS2 inventory value: the public Steam inventory, priced with csgotrader.app's Steam market prices (USD, ~1 MB gzip, kept 6h).
// skipped: per-item Steam priceoverview calls (rate limited to ~20 a minute).
static PRICES: Mutex<Option<(std::time::Instant, HashMap<String, f64>)>> = Mutex::new(None);

fn prices() -> Result<HashMap<String, f64>, &'static str> {
    if let Some((_, p)) = PRICES.lock().unwrap().as_ref().filter(|(t, _)| t.elapsed().as_secs() < 6 * 3600) { return Ok(p.clone()); }
    let v: Value = crate::http().get("https://prices.csgotrader.app/latest/steam.json").call().ok()
        .and_then(|mut r| r.body_mut().with_config().limit(64 << 20).read_json().ok()).ok_or("Price list did not load: try again")?;
    let p = price_map(&v);
    *PRICES.lock().unwrap() = Some((std::time::Instant::now(), p.clone()));
    Ok(p)
}

/// Newest market average per item name: last 24h, else 7, 30, 90 days.
fn price_map(v: &Value) -> HashMap<String, f64> {
    v.as_object().into_iter().flatten()
        .filter_map(|(k, x)| Some((k.clone(), ["last_24h", "last_7d", "last_30d", "last_90d"].iter().find_map(|f| x[f].as_f64())?)))
        .collect()
}

/// Body: JSON Steam64 ID. Returns { items: [{n, i, c, q, p}], total } sorted by value, or why it can't.
pub fn inventory(body: &str) -> Result<Value, &'static str> {
    let id: String = serde_json::from_str(body).map_err(|_| "bad Steam ID")?;
    if id.len() != 17 || !id.bytes().all(|b| b.is_ascii_digit()) { return Err("bad Steam ID"); }
    let inv: Value = match crate::http().get(format!("https://steamcommunity.com/inventory/{id}/730/2?l=english&count=2000")).header("User-Agent", "all-tracker").call() {
        Ok(mut r) => r.body_mut().with_config().limit(32 << 20).read_json().map_err(|_| "Steam sent a bad answer")?,
        Err(ureq::Error::StatusCode(403 | 401)) => return Err("Inventory is private: set it to public in Steam privacy settings"),
        Err(ureq::Error::StatusCode(429)) => return Err("Steam limit reached: try again in a few minutes"),
        Err(_) => return Err("Steam did not answer: try again"),
    };
    Ok(value(&inv, &prices()?))
}

fn value(inv: &Value, prices: &HashMap<String, f64>) -> Value {
    let desc: HashMap<(String, String), &Value> = inv["descriptions"].as_array().into_iter().flatten()
        .filter_map(|d| Some(((d["classid"].as_str()?.into(), d["instanceid"].as_str()?.into()), d))).collect();
    let mut by: HashMap<String, (Value, u64)> = HashMap::new();
    for a in inv["assets"].as_array().into_iter().flatten() {
        let Some(d) = desc.get(&(a["classid"].as_str().unwrap_or("").into(), a["instanceid"].as_str().unwrap_or("").into())) else { continue };
        let Some(n) = d["market_hash_name"].as_str() else { continue };
        let q = a["amount"].as_str().and_then(|x| x.parse().ok()).unwrap_or(1);
        by.entry(n.into()).or_insert_with(|| (json!({ "n": n, "i": d["icon_url"], "c": d["name_color"], "t": d["type"] }), 0)).1 += q;
    }
    let mut items: Vec<Value> = by.into_iter().map(|(n, (mut v, q))| { v["q"] = q.into(); v["p"] = prices.get(&n).copied().into(); v }).collect();
    items.sort_by(|a, b| (b["p"].as_f64().unwrap_or(0.0) * b["q"].as_f64().unwrap_or(1.0)).total_cmp(&(a["p"].as_f64().unwrap_or(0.0) * a["q"].as_f64().unwrap_or(1.0))));
    let total: f64 = items.iter().map(|v| v["p"].as_f64().unwrap_or(0.0) * v["q"].as_f64().unwrap_or(1.0)).sum();
    json!({ "items": items, "total": (total * 100.0).round() / 100.0 })
}

#[test]
fn values_inventory() {
    let inv = json!({ "assets": [{"classid":"1","instanceid":"0","amount":"1"},{"classid":"1","instanceid":"0","amount":"1"},{"classid":"2","instanceid":"0","amount":"3"}],
        "descriptions": [{"classid":"1","instanceid":"0","market_hash_name":"AK","icon_url":"x"},{"classid":"2","instanceid":"0","market_hash_name":"Case"}] });
    let p = price_map(&json!({ "AK": {"last_24h": null, "last_7d": 10.5}, "Case": {"last_24h": 0.5} }));
    let v = value(&inv, &p);
    assert_eq!(v["total"], 22.5);
    assert_eq!(v["items"][0]["n"], "AK");
    assert_eq!(v["items"][0]["q"], 2);
}

#[test]
fn parses_xml() {
    let v = parse("<profile><steamID64>1</steamID64><steamID><![CDATA[fln]]></steamID><avatarMedium><![CDATA[https://a/b.jpg]]></avatarMedium><vacBanned>1</vacBanned></profile>");
    assert_eq!(v, json!({"name": "fln", "avatar": "https://a/b.jpg", "vac": true}));
}
