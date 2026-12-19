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

fn fetch(id: &str) -> Value {
    crate::http()
        .get(format!("https://steamcommunity.com/profiles/{id}?xml=1"))
        .call()
        .ok()
        .and_then(|mut r| r.body_mut().read_to_string().ok())
        .filter(|x| x.contains("<steamID64>"))
        .map_or(Value::Null, |x| parse(&x))
}

/// Body: JSON array of Steam64 IDs. Returns { id: {name, avatar, vac} | null }, fetched in parallel, cached per run.
pub fn profiles(body: &str) -> Value {
    let ids: Vec<String> = serde_json::from_str::<Vec<String>>(body).unwrap_or_default().into_iter()
        .filter(|i| i.len() == 17 && i.bytes().all(|b| b.is_ascii_digit())).take(24).collect();
    let missing: Vec<String> = { let c = CACHE.lock().unwrap(); ids.iter().filter(|i| !c.as_ref().is_some_and(|c| c.contains_key(*i))).cloned().collect() };
    let got: Vec<(String, Value)> = missing.into_iter().map(|i| std::thread::spawn(move || { let v = fetch(&i); (i, v) })).collect::<Vec<_>>()
        .into_iter().filter_map(|h| h.join().ok()).collect();
    let mut c = CACHE.lock().unwrap();
    let c = c.get_or_insert_with(HashMap::new);
    c.extend(got);
    Value::Object(ids.into_iter().map(|i| { let v = c.get(&i).cloned().unwrap_or(Value::Null); (i, v) }).collect())
}

#[test]
fn parses_xml() {
    let v = parse("<profile><steamID64>1</steamID64><steamID><![CDATA[fln]]></steamID><avatarMedium><![CDATA[https://a/b.jpg]]></avatarMedium><vacBanned>1</vacBanned></profile>");
    assert_eq!(v, json!({"name": "fln", "avatar": "https://a/b.jpg", "vac": true}));
}
