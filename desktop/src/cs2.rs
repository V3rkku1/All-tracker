// Steam library lookup + CS2 GSI cfg install (one auth token kept across runs).
use std::{fs, path::PathBuf};

const NAME: &str = "gamestate_integration_alltracker.cfg";

fn steam_roots() -> Vec<PathBuf> {
    let mut roots = vec![];
    #[cfg(windows)]
    if let Ok(o) = {
        use std::os::windows::process::CommandExt;
        // CREATE_NO_WINDOW: no console flash from reg.exe
        std::process::Command::new("reg").args(["query", r"HKCU\Software\Valve\Steam", "/v", "SteamPath"]).creation_flags(0x0800_0000).output()
    } {
        // Line looks like: "    SteamPath    REG_SZ    c:/program files (x86)/steam"
        if let Some(p) = String::from_utf8_lossy(&o.stdout).split("REG_SZ").nth(1) {
            roots.push(PathBuf::from(p.trim()));
        }
    }
    if let Some(h) = std::env::var_os("HOME") {
        let h = PathBuf::from(h);
        roots.extend([h.join(".steam/steam"), h.join(".local/share/Steam")]);
    }
    roots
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
    let mut dirs: Vec<_> = libs
        .into_iter()
        .map(|l| l.join(rel))
        .filter(|d| d.is_dir())
        .collect();
    dirs.sort();
    dirs.dedup();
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
        "\"All Tracker\"\n{{\n  \"uri\" \"http://127.0.0.1:{port}\"\n  \"timeout\" \"5.0\"\n  \"buffer\" \"0.1\"\n  \"throttle\" \"0.5\"\n  \"heartbeat\" \"10.0\"\n  \"auth\" {{ \"token\" \"{token}\" }}\n  \"data\"\n  {{\n    \"provider\" \"1\"\n    \"map\" \"1\"\n    \"round\" \"1\"\n    \"player_id\" \"1\"\n    \"player_state\" \"1\"\n    \"player_match_stats\" \"1\"\n  }}\n}}\n"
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
fn token_roundtrip() {
    assert_eq!(parse_token("  \"auth\" { \"token\" \"cafe12\" }\n").as_deref(), Some("cafe12"));
    assert_eq!(parse_token("no auth here"), None);
}
