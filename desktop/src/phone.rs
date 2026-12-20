// Phone live view: a read-only page on the home network showing the Live card, for players without a second monitor.
// Off by default. The desktop page pushes the rendered card; phones poll it. A random key in the link keeps
// other devices on the network out. The settings page shows the link as a QR code to scan.
// skipped: websockets (2s polling is enough for a score card).
use serde_json::{json, Value};
use std::sync::{Arc, Mutex};
use tiny_http::{Header, Response, Server};

const PORT: u16 = 3418;
static SRV: Mutex<Option<Arc<Server>>> = Mutex::new(None);
static HTML: Mutex<String> = Mutex::new(String::new());
static KEY: Mutex<String> = Mutex::new(String::new());
static SEEN: Mutex<Option<std::time::Instant>> = Mutex::new(None); // last phone poll, for "connected" in settings

const PAGE: &str = r##"<!doctype html><html data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#000"><meta name="apple-mobile-web-app-capable" content="yes"><title>All Tracker Live</title><link rel="stylesheet" href="/style.css?k=KEY">
<style>body{display:block;min-width:0;padding:max(14px,env(safe-area-inset-top)) 14px 24px;overflow:auto}body::before{display:none}
.ph-top{display:flex;align-items:center;gap:10px;margin-bottom:14px}.ph-top b{font-size:17px;letter-spacing:-.01em}.ph-top span{margin-left:auto;font-size:12px;color:var(--mut);display:flex;align-items:center;gap:6px}
.ph-top i{width:8px;height:8px;border-radius:50%;background:var(--green);box-shadow:0 0 8px var(--green)}.off .ph-top i{background:var(--loss,#ff453a);box-shadow:none}
.ph-wait{display:grid;place-items:center;align-content:center;text-align:center;gap:8px;min-height:70vh;color:var(--mut)}.ph-wait b{color:var(--txt);font-size:18px}.ph-wait svg{opacity:.5;animation:ph 2s ease-in-out infinite}
@keyframes ph{50%{opacity:.15}}.vlob{grid-template-columns:1fr!important}.vlob .tbl th:nth-child(4),.vlob .tbl td[data-c=Peak]{display:none}.vlob .tbl{font-size:13px}.vlob .tbl th,.vlob .tbl td{padding-left:8px;padding-right:8px}
.ph-ctl{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:16px}.ph-ctl button{padding:12px;border:0;border-radius:12px;background:var(--card);color:var(--txt);font:600 14px var(--sans)}.ph-ctl button:active{opacity:.6}
.ph-ctl .l{grid-column:1/-1;font-size:12px;color:var(--mut);margin-top:6px}</style></head>
<body><div class="ph-top"><b>All Tracker</b><span><i></i><em id="st" style="font-style:normal">Connecting…</em></span></div><div id="v"></div>
<div class="ph-ctl"><span class="l">Music</span><button data-a="pause">⏸ Pause</button><button data-a="play">▶ Play</button>
<span class="l">Start a game on the PC</span><button data-a="cs2">CS2</button><button data-a="valorant">Valorant</button><button data-a="deadlock" style="grid-column:1/-1">Deadlock</button></div><script>
document.querySelector('.ph-ctl').onclick = e => { const a = e.target.dataset.a; if (!a) return; e.target.disabled = true;
  fetch('/act?a=' + a + '&k=' + encodeURIComponent(k), { method: 'POST' }).then(r => r.text()).then(t => { const b = e.target, was = b.textContent; b.textContent = t === 'ok' ? '✓ Done' : t; setTimeout(() => { b.textContent = was; b.disabled = false; }, 1500); }); };
const k = new URLSearchParams(location.search).get('k'), v = document.getElementById('v'), st = document.getElementById('st');
const wait = '<div class="ph-wait"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg><b>Waiting for a match</b><div>Start CS2, Valorant or Deadlock. This page updates by itself.</div></div>';
let last = null;
const tick = () => fetch('/live?k=' + encodeURIComponent(k)).then(r => { if (!r.ok) throw 0; return r.text(); })
  .then(h => { document.body.classList.remove('off'); st.textContent = 'Connected'; h = h || wait; if (h !== last) v.innerHTML = last = h; })
  .catch(() => { document.body.classList.add('off'); st.textContent = 'PC not reachable'; });
tick(); setInterval(tick, 2000);
</script></body></html>"##;

/// The link as an SVG QR code (dark modules on white, with the quiet zone scanners need).
fn qr_svg(text: &str) -> String {
    let Ok(q) = qrcodegen::QrCode::encode_text(text, qrcodegen::QrCodeEcc::Medium) else { return String::new() };
    let n = q.size();
    let d: String = (0..n).flat_map(|y| (0..n).map(move |x| (x, y))).filter(|&(x, y)| q.get_module(x, y)).map(|(x, y)| format!("M{} {}h1v1h-1z", x + 4, y + 4)).collect();
    format!(r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {0} {0}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="{d}" fill="#000"/></svg>"##, n + 8)
}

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
    let url = format!("http://{}:{PORT}/?k={}", lan_ip().unwrap_or("<this PC's IP>".into()), key());
    let seen = SEEN.lock().unwrap().map(|t| t.elapsed().as_secs());
    Ok(json!({ "on": true, "qr": qr_svg(&url), "url": url, "seen": seen }))
}

fn serve(s: &Server, k: &str) {
    for req in s.incoming_requests() {
        let url = req.url().to_string();
        let (path, q) = url.split_once('?').unwrap_or((&url, ""));
        let ok = q.split('&').any(|p| p == format!("k={k}"));
        let (body, ty, code) = match (ok, path) {
            (true, "/") => (PAGE.replace("KEY", k), "text/html", 200),
            (true, "/live") => { *SEEN.lock().unwrap() = Some(std::time::Instant::now()); (HTML.lock().unwrap().clone(), "text/html", 200) }
            // Phone remote: music and game launch only, the same actions the desktop page has. POST so a link preview can't fire it.
            (true, "/act") if *req.method() == tiny_http::Method::Post => {
                let r = match q.split('&').find_map(|p| p.strip_prefix("a=")) {
                    Some(a @ ("pause" | "play")) => crate::media::set(a == "pause").map_err(|_| "music control failed"),
                    Some(g @ ("cs2" | "valorant" | "deadlock")) => crate::system::launch(g),
                    _ => Err("unknown action"),
                };
                (r.map_or_else(String::from, |_| "ok".into()), "text/plain", 200)
            }
            (true, "/style.css") => (crate::file("/style.css").unwrap_or("").into(), "text/css", 200),
            _ => ("forbidden".into(), "text/plain", 403),
        };
        let _ = req.respond(Response::from_string(body).with_status_code(code).with_header(Header::from_bytes("Content-Type", format!("{ty}; charset=utf-8")).unwrap()));
    }
}

#[test]
fn page_has_key_slot() {
    assert!(PAGE.contains("style.css?k=KEY"));
    let svg = qr_svg("http://192.168.1.2:3418/?k=0123456789abcdef");
    assert!(svg.starts_with("<svg") && svg.contains("h1v1h-1z"));
}
