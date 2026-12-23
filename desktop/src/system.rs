// Riot Client login switcher.
use crate::replays::spawn;
use serde_json::Value;
use std::{fs, path::{Path, PathBuf}, process::Command};

fn riot_exe() -> Result<String, &'static str> {
    // RiotClientInstalls.json: {"rc_default": "C:/Riot Games/Riot Client/RiotClientServices.exe", ...}
    let installs = std::env::var_os("ProgramData").map(|p| PathBuf::from(p).join(r"Riot Games\RiotClientInstalls.json")).ok_or("Riot Client not found")?;
    let v: Value = serde_json::from_str(&fs::read_to_string(installs).map_err(|_| "Riot Client not found")?).map_err(|_| "Riot Client not found")?;
    v["rc_default"].as_str().or(v["rc_live"].as_str()).map(String::from).ok_or("Riot Client not found")
}

// Login switch: the Riot Client keeps a "Stay signed in" login in these files (same list as TcNo Account Switcher).
// Each account's copy lives in %LOCALAPPDATA%\AllTracker\riot\<hex of Riot ID>; no password is ever read or stored.
const RIOT_FILES: [&str; 5] = [r"Data\RiotGamesPrivateSettings.yaml", r"Data\RiotClientPrivateSettings.yaml", r"Data\Cookies", r"Data\Sessions", r"Config\RiotClientSettings.yaml"];
const RIOT_EXES: [&str; 6] = ["VALORANT-Win64-Shipping.exe", "VALORANT.exe", "RiotClientServices.exe", "RiotClientUx.exe", "RiotClientUxRender.exe", "RiotClientCrashHandler.exe"];

fn local(sub: &str) -> Option<PathBuf> { Some(PathBuf::from(std::env::var_os("LOCALAPPDATA")?).join(sub)) }
fn hex(s: &str) -> String { s.bytes().map(|b| format!("{b:02x}")).collect() }
fn unhex(s: &str) -> Option<String> {
    let b: Option<Vec<u8>> = (0..s.len()).step_by(2).map(|i| u8::from_str_radix(s.get(i..i + 2)?, 16).ok()).collect();
    String::from_utf8(b?).ok()
}
fn copy(from: &Path, to: &Path) -> std::io::Result<()> {
    if from.is_dir() {
        fs::create_dir_all(to)?;
        for e in fs::read_dir(from)? { let e = e?; copy(&e.path(), &to.join(e.file_name()))?; }
        Ok(())
    } else if from.exists() {
        fs::create_dir_all(to.parent().unwrap())?;
        fs::copy(from, to).map(drop)
    } else { Ok(()) }
}
fn remove(p: &Path) { let _ = if p.is_dir() { fs::remove_dir_all(p) } else { fs::remove_file(p) }; }
fn copy_set(from: &Path, to: &Path) -> std::io::Result<()> {
    for f in RIOT_FILES { remove(&to.join(f)); copy(&from.join(f), &to.join(f))?; }
    Ok(())
}

/// Riot IDs with a saved login.
pub fn riot_accounts() -> Vec<String> {
    let Some(d) = local(r"AllTracker\riot") else { return vec![] };
    let mut v: Vec<String> = fs::read_dir(d).into_iter().flatten().flatten().filter_map(|e| unhex(e.file_name().to_str()?)).filter(|id| id.split_once('#').is_some_and(|(n, t)| !n.is_empty() && !t.is_empty())).collect();
    v.sort_by_key(|s| s.to_lowercase());
    v
}

/// Saves the login of the account signed in now. Only works when "Stay signed in" was ticked.
pub fn riot_save() -> Result<String, &'static str> {
    let id = crate::valorant::riot_id().ok_or("Open the Riot Client and sign in with \"Stay signed in\" ticked")?;
    let (live, store) = (local(r"Riot Games\Riot Client").ok_or("no LOCALAPPDATA")?, local(r"AllTracker\riot").ok_or("no LOCALAPPDATA")?.join(hex(&id)));
    // Copy to a temp folder first: a locked file mid-copy must not wipe the last good save.
    let tmp = store.with_extension("tmp");
    remove(&tmp);
    copy_set(&live, &tmp).map_err(|_| { remove(&tmp); "Could not save the login files" })?;
    remove(&store);
    fs::rename(&tmp, &store).map_err(|_| "Could not save the login files")?;
    Ok(id)
}

/// Closes the Riot Client and Valorant, puts the saved login of `id` in place and starts the client again.
/// An empty body adds an account: the client restarts signed out, on its login screen.
pub fn riot_switch(body: &str) -> Result<(), &'static str> {
    let id: Option<String> = if body.is_empty() { None } else { Some(serde_json::from_str(body).map_err(|_| "bad account")?) };
    let store = id.map(|id| local(r"AllTracker\riot").map(|d| d.join(hex(&id)))).unwrap_or_default();
    if store.as_ref().is_some_and(|s| !s.is_dir()) { return Err("No saved login for that account"); }
    let _ = riot_save(); // keep the current account's login fresh before swapping it out
    for exe in RIOT_EXES {
        let mut c = Command::new("taskkill");
        c.args(["/F", "/IM", exe]);
        #[cfg(windows)]
        std::os::windows::process::CommandExt::creation_flags(&mut c, 0x0800_0000);
        let _ = c.output();
    }
    std::thread::sleep(std::time::Duration::from_secs(2)); // file locks drop after exit
    let live = local(r"Riot Games\Riot Client").ok_or("no LOCALAPPDATA")?;
    match store {
        Some(store) => copy_set(&store, &live).map_err(|_| "Could not swap the login files: close the Riot Client and try again")?,
        None => RIOT_FILES.iter().for_each(|f| remove(&live.join(f))),
    }
    spawn(Command::new(riot_exe()?))
}

/// Riot ID changed: move the saved login to the new name (a fresher save under the new name wins).
pub fn riot_rename(body: &str) -> Result<(), &'static str> {
    let (from, to): (String, String) = serde_json::from_str(body).map_err(|_| "bad account")?;
    let d = local(r"AllTracker\riot").ok_or("no LOCALAPPDATA")?;
    let (old, new) = (d.join(hex(&from)), d.join(hex(&to)));
    if !old.is_dir() { return Ok(()) }
    if new.is_dir() { remove(&old); return Ok(()) }
    fs::rename(&old, &new).map_err(|_| "Could not rename the saved login")
}

/// Deletes a saved login.
pub fn riot_forget(body: &str) -> Result<(), &'static str> {
    let id: String = serde_json::from_str(body).map_err(|_| "bad account")?;
    fs::remove_dir_all(local(r"AllTracker\riot").ok_or("no LOCALAPPDATA")?.join(hex(&id))).map_err(|_| "Not saved")
}

#[cfg(test)]
mod tests {
    #[test]
    fn hex_round_trip() {
        assert_eq!(super::unhex(&super::hex("Me#EUW ç/..")).as_deref(), Some("Me#EUW ç/.."));
        assert_eq!(super::unhex("zz"), None);
    }
}
