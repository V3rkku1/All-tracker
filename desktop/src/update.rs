// App updater: compares with the latest GitHub release and runs its setup silently.
use serde_json::{json, Value};

// Override at build time with AT_REPO=owner/name.
const REPO: &str = match option_env!("AT_REPO") {
    Some(r) => r,
    None => "V3rkku1/All-tracker",
};
pub const VERSION: &str = env!("CARGO_PKG_VERSION");

fn parse(v: &str) -> Vec<u64> {
    v.trim_start_matches('v').split('.').map(|p| p.parse().unwrap_or(0)).collect()
}

fn latest() -> Result<Value, String> {
    crate::http()
        .get(format!("https://api.github.com/repos/{REPO}/releases/latest"))
        .header("User-Agent", "all-tracker")
        .header("Accept", "application/vnd.github+json")
        .call()
        .map_err(|e| match e {
            ureq::Error::StatusCode(404) => "no public release yet".to_string(),
            e => e.to_string(),
        })?
        .body_mut()
        .read_json()
        .map_err(|e| e.to_string())
}

fn setup_asset(rel: &Value) -> Option<String> {
    rel["assets"].as_array()?.iter().find(|a| a["name"].as_str().is_some_and(|n| n.ends_with("-setup.exe")))?["browser_download_url"]
        .as_str()
        .map(String::from)
}

pub fn check() -> Value {
    match latest() {
        Ok(rel) => {
            let tag = rel["tag_name"].as_str().unwrap_or("");
            json!({
                "current": VERSION, "latest": tag, "newer": parse(tag) > parse(VERSION),
                "notes": rel["body"], "url": rel["html_url"], "installable": setup_asset(&rel).is_some(),
            })
        }
        Err(e) => json!({ "current": VERSION, "error": e }),
    }
}

/// Downloads the setup of the latest release, starts it silently, then exits so files can be replaced.
pub fn install() -> Result<(), String> {
    let rel = latest()?;
    if parse(rel["tag_name"].as_str().unwrap_or("")) <= parse(VERSION) {
        return Err("already up to date".into());
    }
    let url = setup_asset(&rel).ok_or("release has no setup file")?;
    let path = std::env::temp_dir().join("AllTracker-setup.exe");
    let mut body = crate::http().get(&url).header("User-Agent", "all-tracker").call().map_err(|e| e.to_string())?.into_body().into_reader();
    std::io::copy(&mut body, &mut std::fs::File::create(&path).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    // /S = NSIS silent install; the installer relaunches the app when done.
    std::process::Command::new(&path).arg("/S").spawn().map_err(|e| e.to_string())?;
    std::thread::spawn(|| {
        std::thread::sleep(std::time::Duration::from_millis(500));
        std::process::exit(0)
    });
    Ok(())
}

#[test]
fn versions() {
    assert!(parse("v0.10.0") > parse("0.9.9"));
    assert!(parse("v1.0.0") == parse("1.0.0"));
    assert!(parse("") < parse("0.0.1"));
}

#[test]
fn picks_setup_asset() {
    let rel = json!({"assets": [
        {"name": "all-tracker.exe", "browser_download_url": "https://x/a.exe"},
        {"name": "AllTracker-0.3.0-setup.exe", "browser_download_url": "https://x/s.exe"}]});
    assert_eq!(setup_asset(&rel).as_deref(), Some("https://x/s.exe"));
    assert_eq!(setup_asset(&json!({"assets": []})), None);
}
