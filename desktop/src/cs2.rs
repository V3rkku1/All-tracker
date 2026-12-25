// Steam library lookup + CS2 GSI cfg install (one auth token kept across runs).
use std::{fs, path::PathBuf};

const NAME: &str = "gamestate_integration_alltracker.cfg";

fn steam_roots() -> Vec<PathBuf> {
    let mut roots = vec![];
    // Read in place (asked at startup, before the window, and on every replay/log lookup): no reg.exe process each time.
    #[cfg(windows)]
    unsafe {
        use windows::core::w;
        use windows::Win32::System::Registry::{RegGetValueW, HKEY_CURRENT_USER, RRF_RT_REG_SZ};
        let (mut buf, mut n) = ([0u16; 520], 1040u32); // SteamPath, e.g. "c:/program files (x86)/steam"
        if RegGetValueW(HKEY_CURRENT_USER, w!(r"Software\Valve\Steam"), w!("SteamPath"), RRF_RT_REG_SZ, None, Some(buf.as_mut_ptr().cast()), Some(&mut n)).is_ok() {
            let p = String::from_utf16_lossy(&buf[..(n as usize / 2).saturating_sub(1)]);
            if !p.is_empty() { roots.push(PathBuf::from(p)); }
        }
    }
    if let Some(h) = std::env::var_os("HOME") {
        let h = PathBuf::from(h);
        roots.extend([h.join(".steam/steam"), h.join(".local/share/Steam")]);
    }
    roots
}

/// Steam64 ID of the account last signed in to Steam on this PC (loginusers.vdf, "MostRecent" "1").
pub fn steam_user() -> Option<String> {
    steam_roots().iter().find_map(|r| most_recent(&fs::read_to_string(r.join("config/loginusers.vdf")).ok()?))
}

fn most_recent(vdf: &str) -> Option<String> {
    let (mut id, mut first) = (None, None);
    for l in vdf.lines().map(str::trim) {
        let k = l.trim_matches('"');
        if k.len() == 17 && k.starts_with("7656") && k.bytes().all(|b| b.is_ascii_digit()) {
            id = Some(k.to_string());
            first = first.or(id.clone());
        } else if l.replace(char::is_whitespace, "").eq_ignore_ascii_case("\"mostrecent\"\"1\"") {
            return id;
        }
    }
    first
}

/// Existing `<library>/<rel>` dirs across all Steam libraries.
pub fn game_dirs(rel: &str) -> Vec<PathBuf> {
    let mut libs = vec![];
    for root in steam_roots() {
        let vdf = fs::read_to_string(root.join("steamapps/libraryfolders.vdf")).unwrap_or_default();
        // shortcut: line-based vdf read ("path" "D:\\Lib"), fine for Steam's own format.
        for l in vdf.lines().filter(|l| l.trim_start().starts_with("\"path\"")) {
            if let Some(p) = l.split('"').nth(3) {
                libs.push(PathBuf::from(p.replace("\\\\", "\\")));
            }
        }
        libs.push(root);
    }
    let dirs: Vec<_> = libs
        .into_iter()
        .map(|l| l.join(rel))
        .filter(|d| d.is_dir())
        .collect();
    unique(dirs)
}

/// Same folder can come back spelled two ways (registry "c:/program files (x86)/steam" vs vdf "C:\\Program Files (x86)\\Steam"): compare real paths.
fn unique(mut dirs: Vec<PathBuf>) -> Vec<PathBuf> {
    let real = |p: &PathBuf| fs::canonicalize(p).unwrap_or_else(|_| p.clone());
    dirs.sort_by_key(real);
    dirs.dedup_by_key(|p| real(p));
    dirs
}

/// Installs the cfg into every CS2 found; returns the token CS2 will send back.
pub fn install(port: u16) -> String {
    let dirs = game_dirs("steamapps/common/Counter-Strike Global Offensive/game/csgo/cfg");
    let token = dirs
        .iter()
        .find_map(|d| {
            parse_token(&fs::read_to_string(d.join(NAME)).ok()?)
        })
        .unwrap_or_else(|| {
            use std::hash::{BuildHasher, RandomState};
            format!("{:016x}{:016x}", RandomState::new().hash_one(1), RandomState::new().hash_one(2))
        });
    let cfg = format!(
        "\"All Tracker\"\n{{\n  \"uri\" \"http://127.0.0.1:{port}\"\n  \"timeout\" \"5.0\"\n  \"buffer\" \"0.1\"\n  \"throttle\" \"0.25\"\n  \"heartbeat\" \"10.0\"\n  \"auth\" {{ \"token\" \"{token}\" }}\n  \"data\"\n  {{\n    \"provider\" \"1\"\n    \"map\" \"1\"\n    \"round\" \"1\"\n    \"player_id\" \"1\"\n    \"player_state\" \"1\"\n    \"player_match_stats\" \"1\"\n    \"phase_countdowns\" \"1\"\n  }}\n}}\n"
    );
    for d in &dirs {
        let _ = fs::write(d.join(NAME), &cfg);
    }
    token
}

fn parse_token(cfg: &str) -> Option<String> {
    // "auth" { "token" "abc" }
    cfg.split("\"token\"").nth(1)?.split('"').nth(1).map(String::from)
}

#[test]
fn same_dir_once() {
    let d = std::env::temp_dir();
    assert_eq!(unique(vec![d.clone(), d.join("."), d.clone()]).len(), 1);
}

#[test]
fn finds_recent_user() {
    let vdf = "\"users\"\n{\n\t\"76561198000000001\"\n\t{\n\t\t\"MostRecent\"\t\t\"0\"\n\t}\n\t\"76561198000000002\"\n\t{\n\t\t\"AccountName\"\t\t\"x\"\n\t\t\"MostRecent\"\t\t\"1\"\n\t}\n}";
    assert_eq!(most_recent(vdf).as_deref(), Some("76561198000000002"));
    assert_eq!(most_recent("\"76561198000000009\"\n{\n}").as_deref(), Some("76561198000000009"));
    assert_eq!(most_recent(""), None);
}

#[test]
fn token_roundtrip() {
    assert_eq!(parse_token("  \"auth\" { \"token\" \"cafe12\" }\n").as_deref(), Some("cafe12"));
    assert_eq!(parse_token("no auth here"), None);
}
