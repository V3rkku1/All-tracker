// Live Valorant via the Riot Client's local API (same one the client UI uses).
// Gives map, queue and round score from your own presence. Riot exposes no live K/D locally.
use base64::Engine;
use serde_json::Value;
use std::{thread, time::Duration};

fn lockfile() -> Option<(String, String)> {
    let p = std::path::Path::new(&std::env::var_os("LOCALAPPDATA")?).join(r"Riot Games\Riot Client\Config\lockfile");
    // name:pid:port:password:protocol
    let s = std::fs::read_to_string(p).ok()?;
    let f: Vec<_> = s.split(':').collect();
    Some((f.get(2)?.to_string(), f.get(3)?.to_string()))
}

fn presence(agent: &ureq::Agent) -> Option<Value> {
    let (port, pass) = lockfile()?;
    let auth = format!("Basic {}", base64::engine::general_purpose::STANDARD.encode(format!("riot:{pass}")));
    let get = |path: &str| -> Option<Value> {
        agent.get(format!("https://127.0.0.1:{port}{path}")).header("Authorization", &auth).call().ok()?.body_mut().read_json().ok()
    };
    let puuid = get("/chat/v1/session")?["puuid"].as_str()?.to_string();
    let pres = get("/chat/v4/presences")?;
    let me = pres["presences"].as_array()?.iter().find(|p| p["puuid"] == puuid.as_str() && p["product"] == "valorant")?;
    let raw = base64::engine::general_purpose::STANDARD.decode(me["private"].as_str()?).ok()?;
    serde_json::from_slice(&raw).ok()
}

/// Polls every 5s and calls `send` with JSON (or "null" when not in Valorant).
pub fn watch(send: impl Fn(String) + Send + 'static) {
    thread::spawn(move || {
        // Local client uses a self-signed cert on 127.0.0.1 only.
        let agent: ureq::Agent = ureq::Agent::config_builder()
            .tls_config(ureq::tls::TlsConfig::builder().provider(ureq::tls::TlsProvider::NativeTls).disable_verification(true).build())
            .timeout_global(Some(Duration::from_secs(3)))
            .build()
            .into();
        let mut last = String::new();
        loop {
            let now = presence(&agent).map_or("null".into(), |v| v.to_string());
            if now != last {
                send(format!("window.valLive&&valLive({now})"));
                last = now;
            }
            thread::sleep(Duration::from_secs(5));
        }
    });
}
