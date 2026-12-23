// Windows toast ("Live stats ready") and start-with-Windows (HKCU Run key, started hidden in the tray with --tray).
// skipped: COM activator (clicking an old toast in Action Center after the app quit does nothing), toast buttons, images.

#[cfg(windows)]
mod imp {
    use std::sync::Mutex;
    use windows::core::{Ref, HSTRING, IInspectable};
    use windows::Data::Xml::Dom::XmlDocument;
    use windows::Foundation::TypedEventHandler;
    use windows::UI::Notifications::{ToastNotification, ToastNotificationManager};

    const AUMID: &str = "AllTracker";
    // Kept alive so its click handler still fires while the toast is up.
    static LAST: Mutex<Option<ToastNotification>> = Mutex::new(None);

    fn reg(args: &[&str]) -> Result<(), &'static str> {
        use std::os::windows::process::CommandExt;
        // CREATE_NO_WINDOW: no console flash from reg.exe
        let ok = std::process::Command::new("reg").args(args).creation_flags(0x0800_0000).output().is_ok_and(|o| o.status.success());
        ok.then_some(()).ok_or("registry write failed")
    }

    /// Unpackaged apps need their AppUserModelID registered for toasts to show, with a name and icon.
    fn register() {
        let icon = std::env::var_os("LOCALAPPDATA").map(|d| std::path::PathBuf::from(d).join(r"AllTracker\icon.ico"));
        if let Some(i) = icon.as_ref().filter(|i| !i.exists()) {
            let _ = std::fs::create_dir_all(i.parent().unwrap());
            let _ = std::fs::write(i, include_bytes!("../icon.ico"));
        }
        let key = format!(r"HKCU\Software\Classes\AppUserModelId\{AUMID}");
        let _ = reg(&["add", &key, "/v", "DisplayName", "/d", "All Tracker", "/f"]);
        if let Some(i) = icon { let _ = reg(&["add", &key, "/v", "IconUri", "/d", &i.to_string_lossy(), "/f"]); }
    }

    pub fn show(title: &str, body: &str, click: impl Fn() + Send + Sync + 'static) -> windows::core::Result<()> {
        static ONCE: std::sync::Once = std::sync::Once::new();
        ONCE.call_once(register);
        let esc = |s: &str| s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;");
        let xml = XmlDocument::new()?;
        xml.LoadXml(&HSTRING::from(format!(r#"<toast><visual><binding template="ToastGeneric"><text>{}</text><text>{}</text></binding></visual></toast>"#, esc(title), esc(body))))?;
        let t = ToastNotification::CreateToastNotification(&xml)?;
        t.Activated(&TypedEventHandler::new(move |_: Ref<ToastNotification>, _: Ref<IInspectable>| { click(); Ok(()) }))?;
        ToastNotificationManager::CreateToastNotifierWithId(&HSTRING::from(AUMID))?.Show(&t)?;
        *LAST.lock().unwrap() = Some(t);
        Ok(())
    }

    pub fn autostart(on: bool) -> Result<(), &'static str> {
        let key = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
        if !on { let _ = reg(&["delete", key, "/v", AUMID, "/f"]); return Ok(()); } // already gone is fine
        let exe = std::env::current_exe().map_err(|_| "exe path unknown")?;
        reg(&["add", key, "/v", AUMID, "/d", &format!("\"{}\" --tray", exe.display()), "/f"])
    }
}

#[cfg(not(windows))]
mod imp {
    pub fn show(_: &str, _: &str, _: impl Fn() + Send + Sync + 'static) -> Result<(), &'static str> { Err("Windows only") }
    pub fn autostart(_: bool) -> Result<(), &'static str> { Err("Windows only") }
}

/// body: ["title", "text"]
pub fn show(body: &str, click: impl Fn() + Send + Sync + 'static) -> Result<(), String> {
    let (t, b): (String, String) = serde_json::from_str(body).map_err(|e| e.to_string())?;
    imp::show(&t, &b, click).map_err(|e| e.to_string())
}

pub fn autostart(body: &str) -> Result<(), &'static str> { imp::autostart(body == "true") }
