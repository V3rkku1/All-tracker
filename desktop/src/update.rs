// App updater: compares with the latest GitHub release and runs its setup silently.
use serde_json::{json, Value};
use std::sync::Mutex;

/// Install progress the page polls: state idle|downloading|starting|error.
static PROGRESS: Mutex<Option<Value>> = Mutex::new(None);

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
            ureq::Error::StatusCode(403 | 429) => "GitHub limit reached, try again in an hour".to_string(),
            _ => "no connection to GitHub".to_string(),
        })?
        .body_mut()
        .read_json()
        .map_err(|e| e.to_string())
}

/// (download url, size in bytes) of the release's installer.
fn setup_asset(rel: &Value) -> Option<(String, u64)> {
    let a = rel["assets"].as_array()?.iter().find(|a| a["name"].as_str().is_some_and(|n| n.ends_with("-setup.exe")))?;
    Some((a["browser_download_url"].as_str()?.into(), a["size"].as_u64().unwrap_or(0)))
}

/// Commit subjects between two tags: the "what's new" list (release notes are often empty).
fn changes(from: &str, to: &str) -> Vec<String> {
    let v: Value = crate::http().get(format!("https://api.github.com/repos/{REPO}/compare/v{from}...{to}")).header("User-Agent", "all-tracker").call().ok()
        .and_then(|mut r| r.body_mut().read_json().ok()).unwrap_or_default();
    let subjects = v["commits"].as_array().into_iter().flatten().filter_map(|c| c["commit"]["message"].as_str()?.lines().next().map(String::from));
    // Version-bump commits ("v0.5.11", "Release …") are the release itself, not a change in it.
    let bump = |s: &str| s.starts_with("Release ") || s.starts_with("Bump ") || s.starts_with("Merge ") || s.strip_prefix('v').is_some_and(|v| v.starts_with(|c: char| c.is_ascii_digit()));
    let mut out: Vec<String> = subjects.filter(|s| !bump(s)).collect();
    out.reverse(); // newest first
    out
}

pub fn check() -> Value {
    match latest() {
        Ok(rel) => {
            let tag = rel["tag_name"].as_str().unwrap_or("");
            let newer = parse(tag) > parse(VERSION);
            json!({
                "current": VERSION, "latest": tag, "newer": newer, "date": rel["published_at"],
                "changes": if newer { changes(VERSION, tag) } else { vec![] }, "url": rel["html_url"], "installable": setup_asset(&rel).is_some(),
            })
        }
        Err(e) => json!({ "current": VERSION, "error": e }),
    }
}

pub fn progress() -> Value {
    PROGRESS.lock().unwrap().clone().unwrap_or(json!({ "state": "idle" }))
}

fn set(v: Value) {
    *PROGRESS.lock().unwrap() = Some(v);
}

/// Starts downloading the latest setup in the background (poll `progress`), then runs it silently and exits so files can be replaced.
pub fn install() -> Result<(), String> {
    if progress()["state"] == "downloading" { return Ok(()); }
    let rel = latest()?;
    if parse(rel["tag_name"].as_str().unwrap_or("")) <= parse(VERSION) {
        return Err("already up to date".into());
    }
    let (url, total) = setup_asset(&rel).ok_or("release has no setup file")?;
    set(json!({ "state": "downloading", "done": 0, "total": total }));
    std::thread::spawn(move || {
        if let Err(e) = download_and_run(&url, total) { set(json!({ "state": "error", "error": e })); }
    });
    Ok(())
}

fn download_and_run(url: &str, total: u64) -> Result<(), String> {
    use std::io::{Read, Write};
    let path = std::env::temp_dir().join("AllTracker-setup.exe");
    let mut body = crate::http().get(url).header("User-Agent", "all-tracker").call().map_err(|_| "download failed, check your connection")?.into_body().into_reader();
    let mut file = std::fs::File::create(&path).map_err(|e| e.to_string())?;
    let (mut buf, mut done) = (vec![0; 64 * 1024], 0u64);
    loop {
        let n = body.read(&mut buf).map_err(|_| "download interrupted, try again")?;
        if n == 0 { break; }
        file.write_all(&buf[..n]).map_err(|e| e.to_string())?;
        done += n as u64;
        set(json!({ "state": "downloading", "done": done, "total": total }));
    }
    drop(file);
    if total > 0 && done != total { return Err("download incomplete, try again".into()); }
    set(json!({ "state": "starting" }));
    // /S = NSIS silent install; the installer relaunches the app when done.
    std::process::Command::new(&path).arg("/S").spawn().map_err(|e| e.to_string())?;
    std::thread::sleep(std::time::Duration::from_millis(1200)); // let the page show "restarting"
    std::process::exit(0)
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
    assert_eq!(setup_asset(&rel), Some(("https://x/s.exe".into(), 0)));
    assert_eq!(setup_asset(&json!({"assets": []})), None);
}
