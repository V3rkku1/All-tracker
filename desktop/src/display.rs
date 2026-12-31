// Stretched resolution switcher: while a chosen game is the window in front, the desktop runs at that game's
// resolution and refresh rate (optionally GPU-stretched); anything else in front puts the normal mode back.
// CDS_FULLSCREEN changes are temporary: Windows restores the normal mode if the app quits or crashes.
// skipped: per-monitor choice (main monitor only), NVIDIA/AMD driver APIs for custom modes (made in their control panels).
use serde_json::{json, Value};
use std::sync::Mutex;

/// (exe name lowercase, width, height, hz (0 = keep), stretch)
type Profile = (String, u32, u32, u32, bool);
static PROFILES: Mutex<Vec<Profile>> = Mutex::new(Vec::new());
static WATCHING: Mutex<bool> = Mutex::new(false);

/// Body: {"on": bool, "games": [{"exe","w","h","hz","stretch"}]}. Starts the 1s foreground check once.
pub fn auto(body: &str) -> Result<(), &'static str> {
    let v: Value = serde_json::from_str(body).map_err(|_| "bad request")?;
    let on = v["on"] == true;
    *PROFILES.lock().unwrap() = if !on { vec![] } else {
        v["games"].as_array().into_iter().flatten().filter_map(|g| Some((g["exe"].as_str()?.trim().to_ascii_lowercase(), g["w"].as_u64()? as u32, g["h"].as_u64()? as u32, g["hz"].as_u64().unwrap_or(0) as u32, g["stretch"] == true)))
            .filter(|p| !p.0.is_empty() && p.1 >= 640 && p.2 >= 480).collect()
    };
    let mut w = WATCHING.lock().unwrap();
    if !*w {
        *w = true;
        std::thread::spawn(|| {
            let (mut applied, mut away, mut tick) = (None::<String>, 0, 0u32);
            loop {
                std::thread::sleep(std::time::Duration::from_secs(1));
                tick += 1;
                // Valorant rewrites its config when it exits: put the stretched keys back every 5s (writes only on change).
                if tick % 5 == 0 {
                    let val = PROFILES.lock().unwrap().iter().find(|p| p.0 == VAL_EXE && p.4).map(|p| (p.1, p.2));
                    if let Some((w, h)) = val { let _ = valorant_write(w as u64, h as u64); }
                }
                let fg = imp::foreground_exe();
                let hit = PROFILES.lock().unwrap().iter().find(|p| Some(&p.0) == fg.as_ref()).cloned();
                match hit {
                    Some(p) if applied.as_ref() != Some(&p.0) => { if imp::apply(p.1, p.2, p.3, p.4).is_ok() { applied = Some(p.0); } away = 0; }
                    Some(_) => away = 0,
                    // 2s grace: loading screens and launchers briefly take the front.
                    None if applied.is_some() => { away += 1; if away >= 2 { imp::reset(); applied = None; } }
                    None => {}
                }
            }
        });
    }
    Ok(())
}

pub fn modes() -> Value { imp::modes() }
/// Body: {"w","h","hz","stretch"}: try a mode now (the page puts it back after a countdown unless kept).
pub fn test(body: &str) -> Result<(), String> {
    let v: Value = serde_json::from_str(body).map_err(|_| "bad request")?;
    let n = |k: &str| v[k].as_u64().unwrap_or(0) as u32;
    imp::apply(n("w"), n("h"), n("hz"), v["stretch"] == true)
}
pub fn reset() { imp::reset() }

/// Valorant draws black bars on 4:3 unless its config says otherwise. Body: {"w","h"}. Valorant must be closed.
pub fn valorant_fix(body: &str) -> Result<Value, String> {
    let v: Value = serde_json::from_str(body).map_err(|_| "bad request")?;
    valorant_write(v["w"].as_u64().ok_or("bad request")?, v["h"].as_u64().ok_or("bad request")?).map(|n| json!(n))
}
const VAL_EXE: &str = "valorant-win64-shipping.exe";

/// Sets the no-black-bars keys in every Valorant account's GameUserSettings.ini; returns how many configs were found.
fn valorant_write(w: u64, h: u64) -> Result<usize, String> {
    let root = std::path::PathBuf::from(std::env::var_os("LOCALAPPDATA").ok_or("no LOCALAPPDATA")?).join(r"VALORANT\Saved\Config");
    let mut n = 0;
    for f in find_ini(&root, 3) {
        let Ok(t) = std::fs::read_to_string(&f) else { continue };
        let kv = [("bShouldLetterbox", "False".into()), ("bLastConfirmedShouldLetterbox", "False".into()), ("ResolutionSizeX", w.to_string()), ("ResolutionSizeY", h.to_string()),
            ("LastUserConfirmedResolutionSizeX", w.to_string()), ("LastUserConfirmedResolutionSizeY", h.to_string())];
        let new = ini_set(&t, &kv);
        if new.replace("\r\n", "\n").trim_end() != t.replace("\r\n", "\n").trim_end() { std::fs::write(&f, new).map_err(|_| "Could not write the Valorant config (is it read-only?)")?; }
        n += 1;
    }
    if n == 0 { return Err("Valorant config not found: start Valorant once first".into()) }
    Ok(n)
}

/// Every GameUserSettings.ini under dir: Valorant keeps one per account in <id>-<region>\WindowsClient (older builds: \Windows).
fn find_ini(dir: &std::path::Path, depth: u8) -> Vec<std::path::PathBuf> {
    let Ok(rd) = std::fs::read_dir(dir) else { return vec![] };
    rd.flatten().flat_map(|e| {
        let p = e.path();
        if p.is_dir() { if depth > 0 { find_ini(&p, depth - 1) } else { vec![] } }
        else if p.file_name().is_some_and(|n| n.eq_ignore_ascii_case("GameUserSettings.ini")) { vec![p] } else { vec![] }
    }).collect()
}

/// Sets keys in Valorant's settings section, adding the ones that are missing.
fn ini_set(t: &str, kv: &[(&str, String)]) -> String {
    const SEC: &str = "[/Script/ShooterGame.ShooterGameUserSettings]";
    let mut lines: Vec<String> = t.lines().map(|l| {
        let k = l.split('=').next().unwrap_or("");
        kv.iter().find(|(key, _)| *key == k).map_or(l.to_string(), |(k, v)| format!("{k}={v}"))
    }).collect();
    let missing: Vec<String> = kv.iter().filter(|(k, _)| !t.lines().any(|l| l.split('=').next() == Some(*k))).map(|(k, v)| format!("{k}={v}")).collect();
    match lines.iter().position(|l| l.trim() == SEC) {
        Some(i) => { lines.splice(i + 1..i + 1, missing); }
        None if !missing.is_empty() => { lines.push(SEC.into()); lines.extend(missing); }
        None => {}
    }
    lines.join("\r\n") + "\r\n"
}

#[cfg(windows)]
pub use imp::exe_of;

#[cfg(windows)]
mod imp {
    use serde_json::{json, Value};
    use windows::core::{PCWSTR, PWSTR};
    use windows::Win32::Foundation::{CloseHandle, HWND};
    use windows::Win32::Graphics::Gdi::*;
    use windows::Win32::System::Threading::{OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION};
    use windows::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, GetWindowThreadProcessId};

    fn mode(i: ENUM_DISPLAY_SETTINGS_MODE) -> Option<DEVMODEW> {
        let mut m = DEVMODEW { dmSize: size_of::<DEVMODEW>() as u16, ..Default::default() };
        unsafe { EnumDisplaySettingsW(PCWSTR::null(), i, &mut m) }.as_bool().then_some(m)
    }
    pub fn modes() -> Value {
        let mut all: Vec<(u32, u32, u32)> = (0..).map_while(|i| mode(ENUM_DISPLAY_SETTINGS_MODE(i))).filter(|m| m.dmBitsPerPel == 32).map(|m| (m.dmPelsWidth, m.dmPelsHeight, m.dmDisplayFrequency)).collect();
        all.sort_by(|a, b| b.cmp(a));
        all.dedup();
        let c = mode(ENUM_CURRENT_SETTINGS);
        let native = mode(ENUM_REGISTRY_SETTINGS);
        json!({ "current": c.map(|m| [m.dmPelsWidth, m.dmPelsHeight, m.dmDisplayFrequency]), "native": native.map(|m| [m.dmPelsWidth, m.dmPelsHeight, m.dmDisplayFrequency]), "modes": all })
    }
    pub fn apply(w: u32, h: u32, hz: u32, stretch: bool) -> Result<(), String> {
        let mut m = mode(ENUM_CURRENT_SETTINGS).ok_or("Could not read the display mode")?;
        (m.dmPelsWidth, m.dmPelsHeight, m.dmFields) = (w, h, DM_PELSWIDTH | DM_PELSHEIGHT);
        if hz > 0 { m.dmDisplayFrequency = hz; m.dmFields |= DM_DISPLAYFREQUENCY; }
        if stretch { m.Anonymous1.Anonymous2.dmDisplayFixedOutput = DMDFO_STRETCH; m.dmFields |= DM_DISPLAYFIXEDOUTPUT; }
        match unsafe { ChangeDisplaySettingsW(Some(&m), CDS_FULLSCREEN) } {
            DISP_CHANGE_SUCCESSFUL => Ok(()),
            // Some drivers refuse the scaling flag: retry without it, the GPU panel's scaling then decides.
            _ if stretch => apply(w, h, hz, false),
            DISP_CHANGE_BADMODE => Err(format!("Your graphics card doesn't offer {w}×{h}{}. Add it as a custom resolution in NVIDIA Control Panel or AMD Software first.", if hz > 0 { format!(" at {hz} Hz") } else { String::new() })),
            _ => Err("Windows refused the display mode".into()),
        }
    }
    pub fn reset() { unsafe { ChangeDisplaySettingsW(None, CDS_TYPE(0)) }; }
    pub fn foreground_exe() -> Option<String> { exe_of(unsafe { GetForegroundWindow() }) }
    pub fn exe_of(w: HWND) -> Option<String> {
        unsafe {
            let mut pid = 0;
            GetWindowThreadProcessId(w, Some(&mut pid));
            let h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
            let (mut buf, mut n) = ([0u16; 520], 520u32);
            let r = QueryFullProcessImageNameW(h, PROCESS_NAME_WIN32, PWSTR(buf.as_mut_ptr()), &mut n);
            let _ = CloseHandle(h);
            r.ok()?;
            Some(String::from_utf16_lossy(&buf[..n as usize]).rsplit('\\').next()?.to_ascii_lowercase())
        }
    }
}

#[cfg(not(windows))]
mod imp {
    pub fn modes() -> serde_json::Value { serde_json::json!({ "current": null, "native": null, "modes": [] }) }
    pub fn apply(_: u32, _: u32, _: u32, _: bool) -> Result<(), String> { Err("Windows only".into()) }
    pub fn reset() {}
    pub fn foreground_exe() -> Option<String> { None }
}

#[test]
fn finds_ini() {
    let root = std::env::temp_dir().join(format!("at-val-{}", std::process::id()));
    for sub in ["abc-eu/WindowsClient", "def-na/Windows", "CrashReportClient"] { std::fs::create_dir_all(root.join(sub)).unwrap(); }
    for f in ["abc-eu/WindowsClient/GameUserSettings.ini", "def-na/Windows/GameUserSettings.ini", "CrashReportClient/Other.ini"] { std::fs::write(root.join(f), "").unwrap(); }
    let n = find_ini(&root, 3).len();
    std::fs::remove_dir_all(&root).unwrap();
    assert_eq!(n, 2);
}

#[test]
fn ini_keys() {
    let t = "[/Script/ShooterGame.ShooterGameUserSettings]\r\nResolutionSizeX=1920\r\nbShouldLetterbox=True\r\n[Other]\r\nX=1\r\n";
    let r = ini_set(t, &[("ResolutionSizeX", "1280".into()), ("bShouldLetterbox", "False".into()), ("ResolutionSizeY", "960".into())]);
    assert_eq!(r, "[/Script/ShooterGame.ShooterGameUserSettings]\r\nResolutionSizeY=960\r\nResolutionSizeX=1280\r\nbShouldLetterbox=False\r\n[Other]\r\nX=1\r\n");
}
