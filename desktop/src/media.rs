// Pause/resume whatever plays music on Windows (Spotify, browser, ...) via system media controls.
// Resume only touches sessions we paused, so music you stopped yourself stays stopped.
// The phone remote also reads what's playing (title, art, progress) and sends prev/toggle/next to it.
// skipped: media-key toggling (can't tell playing from paused), per-app picking, volume (not in this API).

#[cfg(windows)]
mod imp {
    use std::sync::Mutex;
    use serde_json::{json, Value};
    use windows::Media::Control::{GlobalSystemMediaTransportControlsSession as Session, GlobalSystemMediaTransportControlsSessionManager as Manager, GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status};
    use windows::core::{Error, BOOL};
    use windows::Storage::Streams::DataReader;
    use windows::Win32::Foundation::{HWND, LPARAM, WPARAM};
    use windows::Win32::UI::WindowsAndMessaging::{EnumWindows, GetClassNameW, GetWindowTextW, PostMessageW, WM_APPCOMMAND};

    static PAUSED: Mutex<Vec<Session>> = Mutex::new(Vec::new());

    pub fn pause() -> windows::core::Result<()> {
        for s in Manager::RequestAsync()?.get()?.GetSessions()? {
            if playing(&s) && s.TryPauseAsync()?.get()? {
                PAUSED.lock().unwrap().push(s);
            }
        }
        Ok(())
    }

    pub fn play() -> windows::core::Result<()> {
        for s in std::mem::take(&mut *PAUSED.lock().unwrap()) {
            let _ = s.TryPlayAsync()?.get();
        }
        Ok(())
    }

    fn playing(s: &Session) -> bool { s.GetPlaybackInfo().and_then(|i| i.PlaybackStatus()).is_ok_and(|p| p == Status::Playing) }

    enum Now { App(Session), Spotify(HWND, String, bool) }

    /// Spotify has no media session when its "Show desktop overlay when using media keys" is off.
    /// Its window title still says "Artist - Song" while it plays, and "Spotify Premium" or similar when paused.
    fn spotify() -> Option<(HWND, String)> {
        unsafe extern "system" fn add(w: HWND, all: LPARAM) -> BOOL { unsafe { (*(all.0 as *mut Vec<HWND>)).push(w) }; true.into() }
        let mut all: Vec<HWND> = vec![];
        let _ = unsafe { EnumWindows(Some(add), LPARAM(&raw mut all as isize)) };
        all.into_iter().filter_map(|w| {
            let mut b = [0u16; 512];
            let n = unsafe { GetClassNameW(w, &mut b) } as usize;
            if !String::from_utf16_lossy(&b[..n]).starts_with("Chrome_WidgetWin") { return None; }
            let n = unsafe { GetWindowTextW(w, &mut b) } as usize;
            (n > 0 && crate::display::exe_of(w)? == "spotify.exe").then(|| (w, String::from_utf16_lossy(&b[..n])))
        }).max_by_key(|(_, t)| t.contains(" - "))
    }

    /// What plays comes first, whichever app Windows calls current: a paused browser tab must not hide the music.
    fn pick() -> windows::core::Result<Now> {
        static LAST: Mutex<String> = Mutex::new(String::new()); // song in Spotify's title: gone from there while paused
        let all: Vec<Session> = Manager::RequestAsync().and_then(|m| m.get()).and_then(|m| Ok(m.GetCurrentSession().into_iter().chain(m.GetSessions()?).collect())).unwrap_or_default();
        let titled = |s: &Session| s.TryGetMediaPropertiesAsync().and_then(|p| p.get()?.Title()).is_ok_and(|t| !t.is_empty());
        let mut last = LAST.lock().unwrap();
        if let Some(s) = all.iter().find(|s| playing(s) && titled(s)) { last.clear(); return Ok(Now::App(s.clone())); }
        if let Some((w, t)) = spotify() {
            let on = t.contains(" - ");
            if on { *last = t; }
            if !last.is_empty() { return Ok(Now::Spotify(w, last.clone(), on)); }
        }
        all.into_iter().find(titled).map(Now::App).ok_or_else(Error::empty)
    }

    pub fn now() -> windows::core::Result<Value> {
        let s = match pick()? {
            Now::App(s) => s,
            Now::Spotify(_, t, on) => {
                let (artist, title) = super::split(&t);
                return Ok(json!({ "title": title, "artist": artist, "album": "", "app": "Spotify", "playing": on, "pos": 0, "dur": 0 }));
            }
        };
        let (p, t) = (s.TryGetMediaPropertiesAsync()?.get()?, s.GetTimelineProperties()?);
        let playing = playing(&s);
        let secs = |ticks: i64| ticks as f64 / 1e7;
        let (mut pos, dur, at) = (secs(t.Position()?.Duration), secs(t.EndTime()?.Duration), t.LastUpdatedTime()?.UniversalTime);
        // Apps report the position only now and then; add the time since (Windows time counts 100ns from 1601).
        if playing && at > 0 {
            let u = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default();
            pos += secs((u.as_secs() as i64 + 11_644_473_600) * 10_000_000 + u.subsec_nanos() as i64 / 100 - at);
        }
        let app = s.SourceAppUserModelId()?.to_string();
        // Kaiku is "app.kaiku.player" or "kaiku.exe", depending on what started it.
        let app = if app.to_ascii_lowercase().contains("kaiku") { "Kaiku" } else { app.rsplit(['!', '\\']).next().unwrap_or("").trim_end_matches(".exe") };
        Ok(json!({ "title": p.Title()?.to_string(), "artist": p.Artist()?.to_string(), "album": p.AlbumTitle()?.to_string(),
            "app": app, "playing": playing, "pos": if dur > 0.0 { pos.clamp(0.0, dur) } else { 0.0 }, "dur": dur }))
    }

    pub fn art() -> windows::core::Result<(Vec<u8>, String)> {
        let Now::App(s) = pick()? else { return Err(Error::empty()) }; // a window title has no cover
        let st = s.TryGetMediaPropertiesAsync()?.get()?.Thumbnail()?.OpenReadAsync()?.get()?;
        let n = st.Size()? as u32;
        let r = DataReader::CreateDataReader(&st)?;
        r.LoadAsync(n)?.get()?;
        let mut buf = vec![0; n as usize];
        r.ReadBytes(&mut buf)?;
        Ok((buf, st.ContentType()?.to_string()))
    }

    pub fn act(a: &str) -> windows::core::Result<bool> {
        let s = match pick()? {
            Now::App(s) => s,
            Now::Spotify(w, ..) => {
                let cmd = match a { "next" => 11, "prev" => 12, _ => 14 }; // APPCOMMAND_MEDIA_NEXTTRACK, _PREVIOUSTRACK, _PLAY_PAUSE
                return unsafe { PostMessageW(Some(w), WM_APPCOMMAND, WPARAM(w.0 as usize), LPARAM(cmd << 16)) }.map(|_| true);
            }
        };
        match a { "prev" => s.TrySkipPreviousAsync()?.get(), "next" => s.TrySkipNextAsync()?.get(), _ => s.TryTogglePlayPauseAsync()?.get() }
    }
}

/// "Artist - Song" to its parts. Songs often have " - " too ("Song - Remastered"), artists rarely do.
#[cfg_attr(not(windows), allow(dead_code))]
fn split(t: &str) -> (&str, &str) { t.split_once(" - ").unwrap_or(("", t)) }

#[test]
fn splits_window_title() {
    assert_eq!(split("Daft Punk - One More Time - Radio Edit"), ("Daft Punk", "One More Time - Radio Edit"));
}

/// `quiet`: pause what's playing; otherwise resume what we paused.
pub fn set(quiet: bool) -> Result<(), String> {
    #[cfg(windows)]
    return if quiet { imp::pause() } else { imp::play() }.map_err(|e| e.to_string());
    #[cfg(not(windows))]
    { let _ = quiet; Ok(()) }
}

/// What plays on the PC right now, or null when nothing does.
pub fn now() -> serde_json::Value {
    #[cfg(windows)]
    return imp::now().unwrap_or_default();
    #[cfg(not(windows))]
    serde_json::Value::Null
}

/// Cover art of the current track: (bytes, content type).
pub fn art() -> Option<(Vec<u8>, String)> {
    #[cfg(windows)]
    return imp::art().ok();
    #[cfg(not(windows))]
    None
}

/// `prev`, `next` or `toggle` (play/pause) on the current session.
pub fn act(a: &str) -> Result<(), &'static str> {
    #[cfg(windows)]
    return match imp::act(a) { Ok(true) => Ok(()), Ok(false) => Err("Not supported by this app"), Err(_) => Err("Nothing is playing") };
    #[cfg(not(windows))]
    { let _ = a; Ok(()) }
}
