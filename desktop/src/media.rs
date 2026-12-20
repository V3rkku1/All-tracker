// Pause/resume whatever plays music on Windows (Spotify, browser, ...) via system media controls.
// Resume only touches sessions we paused, so music you stopped yourself stays stopped.
// The phone remote also reads what's playing (title, art, progress) and sends prev/toggle/next to the current session.
// skipped: media-key toggling (can't tell playing from paused), per-app picking, volume (not in this API).

#[cfg(windows)]
mod imp {
    use std::sync::Mutex;
    use serde_json::{json, Value};
    use windows::Media::Control::{GlobalSystemMediaTransportControlsSession as Session, GlobalSystemMediaTransportControlsSessionManager as Manager, GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status};
    use windows::Storage::Streams::DataReader;

    static PAUSED: Mutex<Vec<Session>> = Mutex::new(Vec::new());

    pub fn pause() -> windows::core::Result<()> {
        for s in Manager::RequestAsync()?.get()?.GetSessions()? {
            if s.GetPlaybackInfo()?.PlaybackStatus()? == Status::Playing && s.TryPauseAsync()?.get()? {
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

    fn cur() -> windows::core::Result<Session> { Manager::RequestAsync()?.get()?.GetCurrentSession() }

    pub fn now() -> windows::core::Result<Value> {
        let s = cur()?;
        let (p, t) = (s.TryGetMediaPropertiesAsync()?.get()?, s.GetTimelineProperties()?);
        let playing = s.GetPlaybackInfo()?.PlaybackStatus()? == Status::Playing;
        let secs = |ticks: i64| ticks as f64 / 1e7;
        let (mut pos, dur, at) = (secs(t.Position()?.Duration), secs(t.EndTime()?.Duration), t.LastUpdatedTime()?.UniversalTime);
        // Apps report the position only now and then; add the time since (Windows time counts 100ns from 1601).
        if playing && at > 0 {
            let u = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default();
            pos += secs((u.as_secs() as i64 + 11_644_473_600) * 10_000_000 + u.subsec_nanos() as i64 / 100 - at);
        }
        let app = s.SourceAppUserModelId()?.to_string();
        let app = app.rsplit(['!', '\\']).next().unwrap_or("").trim_end_matches(".exe").to_string();
        Ok(json!({ "title": p.Title()?.to_string(), "artist": p.Artist()?.to_string(), "album": p.AlbumTitle()?.to_string(),
            "app": app, "playing": playing, "pos": if dur > 0.0 { pos.clamp(0.0, dur) } else { 0.0 }, "dur": dur }))
    }

    pub fn art() -> windows::core::Result<(Vec<u8>, String)> {
        let st = cur()?.TryGetMediaPropertiesAsync()?.get()?.Thumbnail()?.OpenReadAsync()?.get()?;
        let n = st.Size()? as u32;
        let r = DataReader::CreateDataReader(&st)?;
        r.LoadAsync(n)?.get()?;
        let mut buf = vec![0; n as usize];
        r.ReadBytes(&mut buf)?;
        Ok((buf, st.ContentType()?.to_string()))
    }

    pub fn act(a: &str) -> windows::core::Result<bool> {
        let s = cur()?;
        match a { "prev" => s.TrySkipPreviousAsync()?.get(), "next" => s.TrySkipNextAsync()?.get(), _ => s.TryTogglePlayPauseAsync()?.get() }
    }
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
