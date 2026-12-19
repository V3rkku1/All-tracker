// Replay manager: lists .dem files of CS2 and Deadlock; play, reveal, rename, delete, download.
// Valorant keeps no replay files on disk, so it is not here.
use serde_json::{json, Value};
use std::{fs, io::Read, path::PathBuf, process::Command, sync::Mutex, time::UNIX_EPOCH};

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

pub fn spawn(mut c: Command) -> Result<(), &'static str> {
    #[cfg(windows)]
    std::os::windows::process::CommandExt::creation_flags(&mut c, 0x0800_0000); // CREATE_NO_WINDOW
    c.spawn().map(drop).map_err(|_| "could not launch")
}

pub fn opener(url: &str) -> Command {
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

// ---- Downloads: valve.net demo links (.dem, or .dem.bz2 holding bzip2 or zstd), streamed to <game>/replays in a background thread.

static DOWNLOADS: Mutex<Vec<Value>> = Mutex::new(Vec::new());

pub fn downloads() -> Value {
    Value::Array(DOWNLOADS.lock().unwrap().clone())
}

fn set(id: usize, f: impl FnOnce(&mut Value)) {
    if let Some(d) = DOWNLOADS.lock().unwrap().get_mut(id) {
        f(d)
    }
}

/// Valve replay servers only (replayNNN.valve.net), so the app can't be told to fetch arbitrary URLs.
fn valve_url(url: &str) -> Option<String> {
    let rest = url.strip_prefix("http://").or_else(|| url.strip_prefix("https://"))?;
    let (host, path) = rest.split_once('/')?;
    let file = path.rsplit('/').next()?.split('?').next()?;
    (host.ends_with(".valve.net") && host.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'.' || b == b'-') && (file.ends_with(".dem") || file.ends_with(".dem.bz2"))).then(|| file.trim_end_matches(".bz2").to_string())
}

pub fn download(body: &str) -> Result<(), &'static str> {
    let v: Value = serde_json::from_str(body).map_err(|_| "bad request")?;
    let url = v["url"].as_str().ok_or("bad request")?.trim().to_string();
    let file = valve_url(&url).ok_or("only replay*.valve.net demo links are supported")?;
    let (game, rel, _) = *GAMES.iter().find(|g| Some(g.0) == v["game"].as_str()).ok_or("unknown game")?;
    // CS2 lists its own downloads as match730_<file>; keep that so the in-game Watch tab sees it too.
    let name = match v["name"].as_str() {
        Some(n) => n.to_string(),
        None if game == "cs2" => format!("match730_{file}"),
        None => file,
    };
    if !safe(&name) {
        return Err("invalid file name");
    }
    let dir = crate::cs2::game_dirs(rel).into_iter().next().ok_or("game not installed")?.join("replays");
    let dest = dir.join(&name);
    if dest.exists() {
        return Err("already downloaded");
    }
    let id = {
        let mut d = DOWNLOADS.lock().unwrap();
        if d.iter().any(|x| x["name"] == name.as_str() && x["state"] == "downloading") {
            return Err("already downloading");
        }
        let id = d.len();
        d.push(json!({ "id": id, "game": game, "name": name, "done": 0, "total": 0, "state": "downloading" }));
        id
    };
    std::thread::spawn(move || {
        let tmp = dest.with_extension("part");
        let r = fetch(id, &url, &dir, &tmp).and_then(|_| fs::rename(&tmp, &dest).map_err(|e| e.to_string()));
        if r.is_err() {
            let _ = fs::remove_file(&tmp);
        }
        set(id, |d| d["state"] = json!(r.map_or_else(|e| format!("error: {e}"), |_| "done".into())));
    });
    Ok(())
}

struct Counter<R>(R, usize, u64);
impl<R: Read> Read for Counter<R> {
    fn read(&mut self, buf: &mut [u8]) -> std::io::Result<usize> {
        let n = self.0.read(buf)?;
        self.2 += n as u64;
        // Progress on compressed bytes, roughly every 1 MiB to keep the lock cold.
        if self.2 >> 20 != (self.2 - n as u64) >> 20 || n == 0 {
            let done = self.2;
            set(self.1, |d| d["done"] = json!(done));
        }
        Ok(n)
    }
}

fn fetch(id: usize, url: &str, dir: &std::path::Path, tmp: &std::path::Path) -> Result<(), String> {
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let res = crate::http().get(url).call().map_err(|e| e.to_string())?;
    let total = res.headers().get("content-length").and_then(|v| v.to_str().ok()?.parse::<u64>().ok()).unwrap_or(0);
    set(id, |d| d["total"] = json!(total));
    let mut body = std::io::BufReader::with_capacity(1 << 20, Counter(res.into_body().into_reader(), id, 0));
    let mut out = std::io::BufWriter::with_capacity(1 << 20, fs::File::create(tmp).map_err(|e| e.to_string())?);
    // Valve serves zstd under a .bz2 name nowadays, so sniff the magic instead of trusting the extension.
    let magic = std::io::BufRead::fill_buf(&mut body).map_err(|e| e.to_string())?.get(..4).unwrap_or_default().to_vec();
    match magic.as_slice() {
        [0x28, 0xb5, 0x2f, 0xfd] => std::io::copy(&mut ruzstd::decoding::StreamingDecoder::new(body).map_err(|e| e.to_string())?, &mut out),
        [b'B', b'Z', b'h', _] => std::io::copy(&mut bzip2::read::MultiBzDecoder::new(body), &mut out),
        _ => std::io::copy(&mut body, &mut out),
    }
    .map_err(|e| e.to_string())?;
    std::io::Write::flush(&mut out).map_err(|e| e.to_string())
}

#[test]
fn safe_names() {
    assert!(safe("clutch ace.dem"));
    for bad in ["../x.dem", "a/b.dem", "a\\b.dem", "C:x.dem", ".dem", "x.txt", "a..dem"] {
        assert!(!safe(bad), "{bad}");
    }
}

#[test]
fn valve_urls() {
    assert_eq!(valve_url("http://replay154.valve.net/1422450/1_2.dem.bz2").as_deref(), Some("1_2.dem"));
    assert_eq!(valve_url("https://replay1.valve.net/730/x.dem").as_deref(), Some("x.dem"));
    for bad in ["http://evil.com/x.dem.bz2", "http://valve.net.evil.com/x.dem", "http://replay1.valve.net/x.exe", "file:///c/x.dem", "http://evil.com#.valve.net/x.dem", "http://evil.com?.valve.net/x.dem"] {
        assert!(valve_url(bad).is_none(), "{bad}");
    }
}
