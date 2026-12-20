// Phone live view: a read-only page on the home network showing the Live card, for players without a second monitor.
// Off by default. The desktop page pushes the rendered card; phones poll it. A random key in the link keeps
// other devices on the network out. skipped: QR code, websockets (2s polling is enough for a score card).
use serde_json::{json, Value};
use std::sync::{Arc, Mutex};
use tiny_http::{Header, Response, Server};

const PORT: u16 = 3418;
static SRV: Mutex<Option<Arc<Server>>> = Mutex::new(None);
static HTML: Mutex<String> = Mutex::new(String::new());
static KEY: Mutex<String> = Mutex::new(String::new());

const PAGE: &str = r#"<!doctype html><html data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>All Tracker Live</title><link rel="stylesheet" href="/style.css?k=KEY"><style>body{display:block;padding:12px;min-width:0;width:auto;height:auto;overflow:auto}body::before{display:none}#v:empty::before{content:"Waiting for a match…";color:var(--mut)}</style></head>
<body><div id="v"></div><script>
const k = new URLSearchParams(location.search).get('k'), v = document.getElementById('v');
setInterval(() => fetch('/live?k=' + encodeURIComponent(k)).then(r => r.ok ? r.text() : '').then(h => { if (v.innerHTML !== h) v.innerHTML = h; }).catch(() => {}), 2000);
</script></body></html>"#;

/// This PC's address on the home network (route lookup only, nothing is sent).
fn lan_ip() -> Option<String> {
    let s = std::net::UdpSocket::bind("0.0.0.0:0").ok()?;
    s.connect("192.168.0.1:80").ok()?;
    Some(s.local_addr().ok()?.ip().to_string())
}

fn key() -> String {
    let mut k = KEY.lock().unwrap();
    if k.is_empty() {
        use std::hash::{BuildHasher, RandomState};
        *k = format!("{:016x}", RandomState::new().hash_one(3));
    }
    k.clone()
}

/// Body: {"on": bool, "html": "..."}. Starts or stops the phone server and returns the link to open.
pub fn set(body: &str) -> Result<Value, &'static str> {
    let v: Value = serde_json::from_str(body).map_err(|_| "bad request")?;
    let mut srv = SRV.lock().unwrap();
    if v["on"] != true {
        if let Some(s) = srv.take() { s.unblock(); }
        HTML.lock().unwrap().clear();
        return Ok(json!({ "on": false }));
    }
    if let Some(h) = v["html"].as_str() { *HTML.lock().unwrap() = h.into(); }
    if srv.is_none() {
        let s = Arc::new(Server::http(("0.0.0.0", PORT)).map_err(|_| "Port 3418 is in use")?);
        let (s2, k) = (s.clone(), key());
        std::thread::spawn(move || serve(&s2, &k));
        *srv = Some(s);
    }
    Ok(json!({ "on": true, "url": format!("http://{}:{PORT}/?k={}", lan_ip().unwrap_or("<this PC's IP>".into()), key()) }))
}

fn serve(s: &Server, k: &str) {
    for req in s.incoming_requests() {
        let url = req.url().to_string();
        let (path, q) = url.split_once('?').unwrap_or((&url, ""));
        let ok = q.split('&').any(|p| p == format!("k={k}"));
        let (body, ty, code) = match (ok, path) {
            (true, "/") => (PAGE.replace("KEY", k), "text/html", 200),
            (true, "/live") => (HTML.lock().unwrap().clone(), "text/html", 200),
            (true, "/style.css") => (crate::file("/style.css").unwrap_or("").into(), "text/css", 200),
            _ => ("forbidden".into(), "text/plain", 403),
        };
        let _ = req.respond(Response::from_string(body).with_status_code(code).with_header(Header::from_bytes("Content-Type", format!("{ty}; charset=utf-8")).unwrap()));
    }
}

#[test]
fn page_has_key_slot() {
    assert!(PAGE.contains("style.css?k=KEY"));
}
