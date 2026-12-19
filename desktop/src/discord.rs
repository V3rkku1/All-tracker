// Discord Rich Presence over Discord's local IPC pipe (no SDK): handshake once, then SET_ACTIVITY frames.
use serde_json::{json, Value};
use std::{fs::File, io::{Read, Write}, sync::Mutex};

static PIPE: Mutex<Option<(String, File)>> = Mutex::new(None);

fn frame(f: &mut File, op: u32, v: &Value) -> std::io::Result<Value> {
    let b = v.to_string();
    let mut out = op.to_le_bytes().to_vec();
    out.extend((b.len() as u32).to_le_bytes());
    out.extend(b.as_bytes());
    f.write_all(&out)?;
    let mut head = [0u8; 8];
    f.read_exact(&mut head)?;
    let mut body = vec![0u8; u32::from_le_bytes(head[4..].try_into().unwrap()) as usize];
    f.read_exact(&mut body)?;
    Ok(serde_json::from_slice(&body).unwrap_or_default())
}

fn connect(id: &str) -> Option<File> {
    (0..10).find_map(|i| {
        let mut f = std::fs::OpenOptions::new().read(true).write(true).open(format!(r"\\.\pipe\discord-ipc-{i}")).ok()?;
        let r = frame(&mut f, 0, &json!({ "v": 1, "client_id": id })).ok()?;
        (r["evt"] == "READY").then_some(f)
    })
}

/// Body: {"id": application id, "activity": {...} or null}. Activity null clears the status.
pub fn set(body: &str) -> Result<(), &'static str> {
    let v: Value = serde_json::from_str(body).map_err(|_| "bad body")?;
    let id = v["id"].as_str().filter(|s| !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit())).ok_or("Discord Application ID must be digits")?;
    let msg = json!({ "cmd": "SET_ACTIVITY", "args": { "pid": std::process::id(), "activity": v["activity"] }, "nonce": format!("{:?}", std::time::Instant::now()) });
    let mut pipe = PIPE.lock().unwrap();
    for _ in 0..2 {
        if pipe.as_ref().is_none_or(|(i, _)| i != id) { *pipe = connect(id).map(|f| (id.to_string(), f)); }
        let Some((_, f)) = pipe.as_mut() else { return Err("Discord is not running") };
        match frame(f, 1, &msg) {
            Ok(r) if r["evt"] == "ERROR" => return Err("Discord refused the status: check the Application ID"),
            Ok(_) => return Ok(()),
            Err(_) => *pipe = None, // Discord restarted: reconnect once
        }
    }
    Err("Discord is not running")
}
