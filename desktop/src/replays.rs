// Replay manager: lists .dem files of CS2 and Deadlock; play, reveal, rename, delete.
// Valorant keeps no replay files on disk, so it is not here.
use serde_json::{json, Value};
use std::{fs, path::PathBuf, process::Command, time::UNIX_EPOCH};

const GAMES: [(&str, &str, u32); 2] = [
    ("cs2", "steamapps/common/Counter-Strike Global Offensive/game/csgo", 730),
    ("deadlock", "steamapps/common/Deadlock/game/citadel", 1422450),
];
const SUBDIRS: [&str; 2] = ["", "replays"];

pub fn list() -> Value {
    let mut out = vec![];
    for (game, rel, _) in GAMES {
        for base in crate::cs2::game_dirs(rel) {
            for sub in SUBDIRS {
                let Ok(rd) = fs::read_dir(base.join(sub)) else { continue };
                for e in rd.flatten() {
                    let name = e.file_name().to_string_lossy().into_owned();
                    let Ok(m) = e.metadata() else { continue };
                    if !name.ends_with(".dem") || !m.is_file() {
                        continue;
                    }
                    let modified = m.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map_or(0, |d| d.as_secs());
                    out.push(json!({ "game": game, "dir": sub, "name": name, "size": m.len(), "modified": modified }));
                }
            }
        }
    }
    out.sort_by_key(|v| std::cmp::Reverse(v["modified"].as_u64()));
    Value::Array(out)
}

/// Bare *.dem file name: no separators, no "..", so it can't leave the replay dir.
fn safe(name: &str) -> bool {
    name.len() > 4 && name.ends_with(".dem") && !name.contains(['/', '\\', ':']) && !name.contains("..")
}

/// Maps {game, dir, name} to a real file. Only bare *.dem names in known dirs: no path traversal.
fn resolve(v: &Value) -> Option<(PathBuf, String, u32)> {
    let (game, sub, name) = (v["game"].as_str()?, v["dir"].as_str()?, v["name"].as_str()?);
    if !SUBDIRS.contains(&sub) || !safe(name) {
        return None;
    }
    let (_, rel, app) = GAMES.iter().find(|g| g.0 == game)?;
    let path = crate::cs2::game_dirs(rel).into_iter().map(|b| b.join(sub).join(name)).find(|p| p.is_file())?;
    let arg = if sub.is_empty() { name.to_string() } else { format!("{sub}/{name}") };
    Some((path, arg, *app))
}

pub fn act(action: &str, body: &str) -> Result<(), &'static str> {
    let v: Value = serde_json::from_str(body).map_err(|_| "bad request")?;
    let (path, arg, app) = resolve(&v).ok_or("replay not found")?;
    match action {
        // shortcut: Steam passes +playdemo only when the game starts; if it is already running, use console `playdemo`.
        "play" => spawn(opener(&format!("steam://run/{app}//+playdemo {}", arg.replace(' ', "%20")))),
        "show" => spawn(reveal(&path)),
        "delete" => fs::remove_file(&path).map_err(|_| "delete failed"),
        "rename" => {
            let to = v["to"].as_str().map(|t| if t.ends_with(".dem") { t.to_string() } else { format!("{t}.dem") }).ok_or("bad request")?;
            let dest = path.with_file_name(&to);
            if !safe(&to) || dest.exists() {
                return Err("invalid or taken name");
            }
            fs::rename(&path, dest).map_err(|_| "rename failed")
        }
        _ => Err("unknown action"),
    }
}

fn spawn(mut c: Command) -> Result<(), &'static str> {
    #[cfg(windows)]
    std::os::windows::process::CommandExt::creation_flags(&mut c, 0x0800_0000); // CREATE_NO_WINDOW
    c.spawn().map(drop).map_err(|_| "could not launch")
}

fn opener(url: &str) -> Command {
    #[cfg(windows)]
    let mut c = Command::new("rundll32");
    #[cfg(windows)]
    c.args(["url.dll,FileProtocolHandler", url]);
    #[cfg(not(windows))]
    let mut c = Command::new("xdg-open");
    #[cfg(not(windows))]
    c.arg(url);
    c
}

fn reveal(path: &std::path::Path) -> Command {
    #[cfg(windows)]
    {
        let mut c = Command::new("explorer");
        // explorer needs /select,"path" unquoted as one raw arg
        std::os::windows::process::CommandExt::raw_arg(&mut c, format!("/select,\"{}\"", path.display()));
        c
    }
    #[cfg(not(windows))]
    opener(&path.parent().unwrap_or(path).display().to_string())
}

#[test]
fn safe_names() {
    assert!(safe("clutch ace.dem"));
    for bad in ["../x.dem", "a/b.dem", "a\\b.dem", "C:x.dem", ".dem", "x.txt", "a..dem"] {
        assert!(!safe(bad), "{bad}");
    }
}
