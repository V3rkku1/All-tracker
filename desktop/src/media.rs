// Pause/resume whatever plays music on Windows (Spotify, browser, ...) via system media controls.
// Resume only touches sessions we paused, so music you stopped yourself stays stopped.
// skipped: media-key toggling (can't tell playing from paused), per-app picking.

#[cfg(windows)]
mod imp {
    use std::sync::Mutex;
    use windows::Media::Control::{GlobalSystemMediaTransportControlsSession as Session, GlobalSystemMediaTransportControlsSessionManager as Manager, GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status};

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
}

/// `quiet`: pause what's playing; otherwise resume what we paused.
pub fn set(quiet: bool) -> Result<(), String> {
    #[cfg(windows)]
    return if quiet { imp::pause() } else { imp::play() }.map_err(|e| e.to_string());
    #[cfg(not(windows))]
    { let _ = quiet; Ok(()) }
}
