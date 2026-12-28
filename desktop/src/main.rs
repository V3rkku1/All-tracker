// Native window around ../web + live CS2 (Game State Integration) and Valorant (Riot local API),
// replay manager/downloader and self-updater behind a localhost API.
// skipped: Tauri, async runtime, config files. wry webview + tiny_http on one thread.
#![windows_subsystem = "windows"]

use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder};
use tao::window::WindowBuilder;
use tiny_http::{Header, Method, Response};
use wry::WebViewBuilder;

/// Hidden in the tray: let WebView2 drop caches and page out memory. No-op on runtimes older than the API.
#[cfg(windows)]
fn mem_low(w: &wry::WebView, low: bool) {
    use webview2_com::Microsoft::Web::WebView2::Win32::*;
    use windows::core::Interface;
    use wry::WebViewExtWindows;
    if let Ok(v) = w.webview().cast::<ICoreWebView2_19>() {
        let _ = unsafe { v.SetMemoryUsageTargetLevel(if low { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW } else { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL }) };
    }
}
#[cfg(not(windows))]
fn mem_low(_: &wry::WebView, _: bool) {}

mod cs2;
mod discord;
mod display;
mod media;
mod phone;
mod replays;
mod steam;
mod system;
mod toast;
mod update;
mod valorant;

const PORT: u16 = 3417;
const ADDR: &str = "127.0.0.1:3417";
// Event-loop messages besides page JS (which always starts with "window."). SITE_BAR = back bar height in CSS px.
const OPEN: &str = "\0open:";
const CLOSE: &str = "\0close";
const LOGIN: &str = "\0riotlogin"; // open Riot's sign-in page (shop without the Riot Client)
const LOGIN_DONE: &str = "\0riotdone";
const READY: &str = "\0ready"; // page painted: show the window (no white flash on start)
const SHOW: &str = "\0show"; // tray click, or the app started again while hidden in the tray
const QUIT: &str = "\0quit";
const OVERLAY: &str = "\0overlay:"; // + "1" open / "0" close the mini live window
const OVHTML: &str = "\0ovhtml"; // new mini window content: push it in
const OVLOCK: &str = "\0ovlock:"; // + "1" locked: no frame, see-through, clicks go to the game / "0" movable
// Mini live window: the main page posts its Live card here, the always-on-top window polls it. One copy of the app, no second poller.
static OVERLAY_HTML: std::sync::Mutex<String> = std::sync::Mutex::new(String::new());
const OVERLAY_PAGE: &str = r#"<!DOCTYPE html><html data-theme="dark"><head><meta charset="utf-8"><title>All Tracker · Live</title><link rel="stylesheet" href="/style.css">
<style>html,body{background:#000}body{display:block;padding:8px;min-height:0}.live-card{margin:0}
.lock,.lock body{background:transparent}.lock .live-card,.lock .board>*{background:rgba(0,0,0,.62)!important;border-color:transparent!important}.lock #v>.hint{display:none}</style></head><body><div id="v"><div class="hint">Not in a match</div></div><script>
window.ov = h => { v.innerHTML = h || '<div class="hint">Not in a match</div>'; }; // the app pushes each change (no polling)
fetch('/api/overlay/html', { headers: { 'X-AT': '1' } }).then(r => r.text()).then(ov).catch(() => {});
</script></body></html>"#;
const SITE_BAR: f64 = 44.0;

// Web UI baked into the exe: (path, content type, text).
macro_rules! files {
    ($($path:literal => $ty:literal),* $(,)?) => { &[$(($path, $ty, include_str!(concat!("../../web", $path)))),*] };
}
const FILES: &[(&str, &str, &str)] = files! {
    "/index.html" => "text/html",
    "/style.css" => "text/css",
    "/app.js" => "text/javascript",
    "/crosshair.js" => "text/javascript",
    "/pros.js" => "text/javascript",
    "/vendor/csgo-sharecode/index.js" => "text/javascript",
    "/vendor/csgo-sharecode/share-code.js" => "text/javascript",
    "/vendor/csgo-sharecode/crosshair.js" => "text/javascript",
    "/vendor/csgo-sharecode/crosshair-format.js" => "text/javascript",
    "/vendor/csgo-sharecode/legacy-crosshair.js" => "text/javascript",
};

/// A baked-in web file by path.
pub fn file(path: &str) -> Option<&'static str> {
    FILES.iter().find(|f| f.0 == path).map(|f| f.2)
}

// Shared API keys baked in at build time (CI secrets), never in the repo. Anyone with the exe can extract them.
const KEYS: [(&str, Option<&str>); 2] = [("cs2", option_env!("AT_LEETIFY_KEY")), ("valorant", option_env!("AT_HENRIK_KEY"))];

type Resp = Response<std::io::Cursor<Vec<u8>>>;

/// Shared HTTPS client (system TLS: schannel on Windows).
pub fn http() -> ureq::Agent {
    ureq::Agent::config_builder()
        .tls_config(ureq::tls::TlsConfig::builder().provider(ureq::tls::TlsProvider::NativeTls).root_certs(ureq::tls::RootCerts::PlatformVerifier).build())
        .timeout_connect(Some(std::time::Duration::from_secs(10)))
        .timeout_recv_response(Some(std::time::Duration::from_secs(20))) // a stalled server (Riot store) must not hang a page; bodies (downloads) stay unlimited
        .build()
        .into()
}

fn text(s: impl Into<String>, code: u16) -> Resp {
    Response::from_string(s).with_status_code(code)
}

fn json(v: serde_json::Value) -> Resp {
    Response::from_string(v.to_string()).with_header(Header::from_bytes("Content-Type", "application/json").unwrap())
}

/// Whether Deadlock is running on this PC (deadlock-api only knows the top-200 matches of the watch tab).
fn deadlock_running() -> bool {
    // Asked every 30 s: read the registry and the process list in place instead of starting reg.exe and tasklist.exe.
    #[cfg(windows)]
    unsafe {
        use windows::core::w;
        use windows::Win32::Foundation::CloseHandle;
        use windows::Win32::System::Diagnostics::ToolHelp::{CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS};
        use windows::Win32::System::Registry::{RegGetValueW, HKEY_CURRENT_USER, RRF_RT_REG_DWORD};
        // Steam's RunningAppID (1422450 = Deadlock) also covers a renamed exe; the process list covers Steam not updating it or a non-Steam launch.
        let (mut app, mut n) = (0u32, 4u32);
        if RegGetValueW(HKEY_CURRENT_USER, w!(r"Software\Valve\Steam"), w!("RunningAppID"), RRF_RT_REG_DWORD, None, Some(&mut app as *mut u32 as *mut _), Some(&mut n)).is_ok() && app == 1_422_450 {
            return true;
        }
        // Deadlock's exe is game\bin\win64\project8.exe (its Valve codename), not deadlock.exe.
        let Ok(snap) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) else { return false };
        let mut e = PROCESSENTRY32W { dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32, ..Default::default() };
        let mut found = false;
        let mut more = Process32FirstW(snap, &mut e).is_ok();
        while more && !found {
            let name = &e.szExeFile[..e.szExeFile.iter().position(|&c| c == 0).unwrap_or(e.szExeFile.len())];
            found = String::from_utf16_lossy(name).eq_ignore_ascii_case("project8.exe");
            more = Process32NextW(snap, &mut e).is_ok();
        }
        let _ = CloseHandle(snap);
        found
    }
    #[cfg(not(windows))]
    false
}

/// Deadlock's console.log (written with the -condebug launch option): the newest match ID on a line mentioning a match.
/// shortcut: guesses the ID as an 8-11 digit number on a "match" line; tighten once the real log format is known.
fn deadlock_log() -> serde_json::Value {
    let log = cs2::game_dirs("steamapps/common/Deadlock/game/citadel").into_iter().map(|d| d.join("console.log")).find(|p| p.is_file());
    let Some(log) = log else { return serde_json::json!({ "found": false }) };
    let text = std::fs::read(&log).map(|b| String::from_utf8_lossy(&b[b.len().saturating_sub(512 * 1024)..]).into_owned()).unwrap_or_default();
    let lines: Vec<&str> = text.lines().filter(|l| l.to_ascii_lowercase().contains("match")).collect();
    serde_json::json!({ "found": true, "id": lines.iter().rev().find_map(|l| match_id(l)) })
}

fn match_id(line: &str) -> Option<u64> {
    line.split(|c: char| !c.is_ascii_digit()).find(|d| (8..=11).contains(&d.len())).and_then(|d| d.parse().ok())
}

#[test]
fn finds_match_id() {
    assert_eq!(match_id("[Client] Joining match 159729173 on server"), Some(159729173));
    assert_eq!(match_id("match_id=159729173,"), Some(159729173));
    assert_eq!(match_id("match 12:01:02"), None);
}

fn api(path: &str, body: &str) -> Resp {
    let done = |r: Result<(), String>| r.map_or_else(|e| text(e, 400), |_| text("ok", 200));
    match path {
        "/api/app" => json(serde_json::json!({ "version": update::VERSION, "keys": KEYS.iter().filter_map(|(g, k)| Some((g.to_string(), k.filter(|k| !k.is_empty())?.into()))).collect::<serde_json::Map<_, _>>(), "steam": cs2::steam_user() })),
        "/api/replays" => json(replays::list()),
        "/api/replays/download" => done(replays::download(body).map_err(String::from)),
        "/api/media" => done(media::set(body == r#""pause""#)),
        "/api/deadlock/log" => json(deadlock_log()),
        "/api/deadlock/running" => json(serde_json::json!(deadlock_running())),
        "/api/autostart" => done(toast::autostart(body).map_err(String::from)),
        "/api/discord" => done(discord::set(body).map_err(String::from)),
        "/api/riot/accounts" => json(serde_json::json!(system::riot_accounts())),
        "/api/riot/save" => system::riot_save().map_or_else(|e| text(e, 400), |id| json(serde_json::json!(id))),
        "/api/riot/switch" => done(system::riot_switch(body).map_err(String::from)),
        "/api/riot/web" => json(serde_json::json!({ "signed": valorant::web_signed_in() })),
        "/api/riot/weblogout" => done(valorant::web_logout().map_err(String::from)),
        "/api/site" => valorant::site(body, false).map_or_else(|e| text(e, 400), |qr| text(qr, 200)),
        "/api/site/remove" => done(valorant::site(body, true).map(drop)),
        "/api/riot/rename" => done(system::riot_rename(body).map_err(String::from)),
        "/api/riot/forget" => done(system::riot_forget(body).map_err(String::from)),
        "/api/phone" => phone::set(body).map_or_else(|e| text(e, 400), json),
        "/api/valaccount" => valorant::account(&serde_json::from_str::<String>(body).unwrap_or_default()).map_or_else(|e| text(e, 400), json),
        "/api/cs2inv" => steam::inventory(body).map_or_else(|e| text(e, 400), json),
        "/api/valshop" => valorant::shop(&serde_json::from_str::<String>(body).unwrap_or_default()).map_or_else(|e| text(e, 400), json),
        "/api/downloads" => json(replays::downloads()),
        "/api/res" => json(display::modes()),
        "/api/res/test" => done(display::test(body)),
        "/api/res/reset" => { display::reset(); text("ok", 200) }
        "/api/res/auto" => done(display::auto(body).map_err(String::from)),
        "/api/res/valfix" => display::valorant_fix(body).map_or_else(|e| text(e, 400), json),
        "/api/steam" => json(steam::profiles(body)),
        "/api/update" => json(update::check()),
        "/api/update/install" => done(update::install()),
        "/api/update/progress" => json(update::progress()),
        p => match p.strip_prefix("/api/replays/") {
            Some(action) => done(replays::act(action, body).map_err(String::from)),
            None => text("not found", 404),
        },
    }
}

/// Windows 11 title bar in the app's colours (DWM caption/text/border; Windows 10 only takes dark mode).
#[cfg(windows)]
fn title_bar(hwnd: isize, light: bool) {
    #[link(name = "dwmapi")]
    extern "system" {
        fn DwmSetWindowAttribute(hwnd: isize, attr: u32, value: *const u32, size: u32) -> i32;
    }
    // COLORREF is 0x00BBGGRR.
    let (dark, caption, text, border) = if light { (0, 0xf7f2f2, 0x000000, 0xdedada) } else { (1, 0x000000, 0xffffff, 0x2a2a2a) };
    for (attr, v) in [(20, dark), (35, caption), (36, text), (34, border)] {
        unsafe { DwmSetWindowAttribute(hwnd, attr, &v, 4) };
    }
}

fn main() {
    let event_loop = EventLoopBuilder::<String>::with_user_event().build();
    let proxy = event_loop.create_proxy();
    // Port taken = app already running (maybe hidden in the tray): bring that window back instead.
    let Ok(server) = tiny_http::Server::http(ADDR) else {
        let _ = ureq::post(format!("http://{ADDR}/api/show")).header("X-AT", "1").send("");
        return;
    };
    let token = cs2::install(PORT);
    let vp = event_loop.create_proxy();
    valorant::watch(move |js| drop(vp.send_event(js)));

    let token = std::sync::Arc::new(token);
    std::thread::spawn(move || {
        for mut req in server.incoming_requests() {
            // A thread per request: a slow call (GitHub, Steam, Riot) never stalls the page or CS2's posts.
            let (proxy, token) = (proxy.clone(), token.clone());
            std::thread::spawn(move || {
                let mut body = String::new();
                let _ = req.as_reader().read_to_string(&mut body);
                let path = req.url().split('?').next().unwrap_or("/").to_string();
                let resp = if path.starts_with("/api/") {
                    // Other sites can't send X-AT without a CORS preflight we never answer; Host check stops DNS rebinding.
                    let has = |k: &'static str, v: Option<&str>| req.headers().iter().any(|h| h.field.equiv(k) && v.is_none_or(|v| h.value.as_str() == v));
                    if !(has("X-AT", None) && has("Host", Some(ADDR))) { text("forbidden", 403) }
                    else if path == "/api/show" { let _ = proxy.send_event(SHOW.into()); text("ok", 200) }
                    else if path == "/api/overlay" { let _ = proxy.send_event(format!("{OVERLAY}{}", if body == "true" { 1 } else { 0 })); text("ok", 200) }
                    else if path == "/api/overlay/lock" { let _ = proxy.send_event(format!("{OVLOCK}{}", if body == "true" { 1 } else { 0 })); text("ok", 200) }
                    else if path == "/api/overlay/post" { *OVERLAY_HTML.lock().unwrap_or_else(|e| e.into_inner()) = serde_json::from_str(&body).unwrap_or_default(); let _ = proxy.send_event(OVHTML.into()); text("ok", 200) }
                    else if path == "/api/overlay/html" { text(OVERLAY_HTML.lock().unwrap_or_else(|e| e.into_inner()).clone(), 200) }
                    else if path == "/api/notify" { let p = std::sync::Mutex::new(proxy.clone()); toast::show(&body, move || drop(p.lock().unwrap().send_event(SHOW.into()))).map_or_else(|e| text(e, 400), |_| text("ok", 200)) }
                    else { api(&path, &body) }
                } else if *req.method() == Method::Post {
                    // CS2 GSI. Token check drops fake posts; re-serializing means only data, never script, reaches the webview.
                    if let Ok(mut v) = serde_json::from_str::<serde_json::Value>(&body) {
                        if v["auth"]["token"] == token.as_str() {
                            v.as_object_mut().map(|o| o.remove("auth"));
                            let _ = proxy.send_event(format!("window.gsi&&gsi({v})"));
                        }
                    }
                    text("", 200)
                } else {
                    let path = if path == "/" { "/index.html" } else { &path };
                    if path == "/overlay" { return drop(req.respond(Response::from_string(OVERLAY_PAGE).with_header(Header::from_bytes("Content-Type", "text/html; charset=utf-8").unwrap()))); }
                    match FILES.iter().find(|f| f.0 == path) {
                        Some((_, ty, data)) => Response::from_string(*data)
                            .with_header(Header::from_bytes("Content-Type", format!("{ty}; charset=utf-8")).unwrap()),
                        None => text("not found", 404),
                    }
                };
                let _ = req.respond(resp);
            });
        }
    });

    // Started with Windows (Run key): stay hidden in the tray until opened.
    let tray = std::env::args().any(|a| a == "--tray");
    let window = WindowBuilder::new()
        .with_title("All Tracker")
        .with_visible(false) // shown on READY, or never when started in the tray
        .with_theme(Some(tao::window::Theme::Dark))
        .with_inner_size(tao::dpi::LogicalSize::new(1240.0, 800.0))
        .with_min_inner_size(tao::dpi::LogicalSize::new(900.0, 600.0))
        .build(&event_loop)
        .unwrap();

    // wry drops target=_blank links without a handler: web links (tracker sites) open in an in-app view under the page's back bar.
    let op = event_loop.create_proxy();
    let open = move |url: String, _| {
        if url.starts_with("https://") {
            let _ = op.send_event(format!("{OPEN}{url}"));
        }
        wry::NewWindowResponse::Deny
    };
    let builder = WebViewBuilder::new().with_url(format!("http://{ADDR}/")).with_background_color((0, 0, 0, 255)).with_initialization_script(if tray { "window.trayed=true" } else { "" }).with_new_window_req_handler(open.clone());
    let builder = {
        let rp = event_loop.create_proxy();
        let fallback = event_loop.create_proxy();
        std::thread::spawn(move || { std::thread::sleep(std::time::Duration::from_secs(3)); let _ = fallback.send_event(READY.into()); }); // page never loads: show anyway
        builder.with_on_page_load_handler(move |e, _| if let wry::PageLoadEvent::Finished = e { let _ = rp.send_event(READY.into()); })
    };
    #[cfg(windows)]
    let builder = {
        use tao::platform::windows::{IconExtWindows, WindowExtWindows};
        window.set_window_icon(tao::window::Icon::from_resource(1, None).ok()); // id 1 = icon.ico embedded by build.rs
        let hwnd = window.hwnd();
        title_bar(hwnd, false);
        let cp = event_loop.create_proxy();
        // The page posts its resolved theme so the title bar follows it, or "close" from the site view's back bar.
        builder.with_ipc_handler(move |req| match req.body().as_str() {
            "close" => drop(cp.send_event(CLOSE.into())),
            "riotlogin" => drop(cp.send_event(LOGIN.into())),
            t => title_bar(hwnd, t == "light"),
        })
    };
    #[cfg(not(target_os = "linux"))]
    let webview = builder.build(&window).unwrap();
    #[cfg(target_os = "linux")]
    let webview = {
        use tao::platform::unix::WindowExtUnix;
        use wry::WebViewBuilderExtUnix;
        builder.build_gtk(window.default_vbox().unwrap()).unwrap()
    };

    // Site view: a child webview below the page's back bar, reused between links.
    let mut site: Option<wry::WebView> = None;
    // Riot sign-in view: incognito, so Riot's cookies live only in the app's encrypted copy, never in WebView2's profile.
    let mut login: Option<wry::WebView> = None;
    let lp = event_loop.create_proxy();
    let bounds = |w: &tao::window::Window| {
        let (size, bar) = (w.inner_size(), (SITE_BAR * w.scale_factor()) as u32);
        wry::Rect { position: wry::dpi::PhysicalPosition::new(0, bar).into(), size: wry::dpi::PhysicalSize::new(size.width, size.height.saturating_sub(bar)).into() }
    };

    // Tray: closing the window hides it here; tracking and the phone view keep running. Quit is in the tray menu.
    #[cfg(windows)]
    let _tray = {
        use tray_icon::{menu::{Menu, MenuEvent, MenuItem}, MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
        let (menu, open_i, quit_i) = (Menu::new(), MenuItem::new("Open All Tracker", true, None), MenuItem::new("Quit", true, None));
        let _ = menu.append_items(&[&open_i, &quit_i]);
        let (quit_id, p) = (quit_i.id().clone(), std::sync::Mutex::new(event_loop.create_proxy()));
        MenuEvent::set_event_handler(Some(move |e: MenuEvent| drop(p.lock().unwrap().send_event(if e.id == quit_id { QUIT } else { SHOW }.into()))));
        let p = std::sync::Mutex::new(event_loop.create_proxy());
        TrayIconEvent::set_event_handler(Some(move |e| if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e { let _ = p.lock().unwrap().send_event(SHOW.into()); }));
        TrayIconBuilder::new().with_tooltip("All Tracker").with_menu(Box::new(menu)).with_menu_on_left_click(false)
            .with_icon(tray_icon::Icon::from_resource(1, None).expect("icon.ico resource")).build().ok()
    };

    let mut shown = false;
    let mut overlay: Option<(tao::window::Window, wry::WebView)> = None;
    event_loop.run(move |event, target, flow| {
        *flow = ControlFlow::Wait;
        match event {
            Event::UserEvent(e) if e.starts_with(OVERLAY) => {
                overlay = None; // reopen = fresh window; "0" just closes
                if e.ends_with('1') {
                    let w = WindowBuilder::new().with_title("All Tracker · Live").with_always_on_top(true).with_theme(Some(tao::window::Theme::Dark))
                        .with_inner_size(tao::dpi::LogicalSize::new(420.0, 300.0)).with_min_inner_size(tao::dpi::LogicalSize::new(260.0, 140.0)).with_transparent(true).build(target);
                    if let Ok(w) = w {
                        let b = WebViewBuilder::new().with_url(format!("http://{ADDR}/overlay")).with_transparent(true); // the page paints black until locked
                        #[cfg(not(target_os = "linux"))]
                        let v = b.build(&w);
                        #[cfg(target_os = "linux")]
                        let v = { use tao::platform::unix::WindowExtUnix; use wry::WebViewBuilderExtUnix; b.build_gtk(w.default_vbox().unwrap()) };
                        overlay = v.ok().map(|v| (w, v));
                    }
                }
                let _ = webview.evaluate_script(&format!("window.ovState&&ovState({})", overlay.is_some()));
            }
            Event::UserEvent(e) if e == OVHTML => if let Some((_, v)) = &overlay {
                let h = serde_json::to_string(&*OVERLAY_HTML.lock().unwrap_or_else(|e| e.into_inner())).unwrap_or_default(); // a JS string literal
                let _ = v.evaluate_script(&format!("window.ov&&ov({h})"));
            },
            Event::UserEvent(e) if e.starts_with(OVLOCK) => if let Some((w, v)) = &overlay {
                let on = e.ends_with('1');
                w.set_decorations(!on);
                let _ = w.set_ignore_cursor_events(on); // locked: clicks pass to the game, the window never takes focus
                let _ = v.evaluate_script(&format!("document.documentElement.classList.toggle('lock',{on})"));
            },
            Event::WindowEvent { window_id, event: WindowEvent::CloseRequested, .. } if overlay.as_ref().is_some_and(|o| o.0.id() == window_id) => {
                overlay = None;
                let _ = webview.evaluate_script("window.ovState&&ovState(false)");
            }
            Event::UserEvent(e) if e.starts_with(OPEN) => {
                let url = &e[OPEN.len()..];
                match &site {
                    Some(s) => drop((s.load_url(url), s.set_bounds(bounds(&window)), s.set_visible(true))),
                    None => site = WebViewBuilder::new().with_url(url).with_bounds(bounds(&window)).with_new_window_req_handler(open.clone()).build_as_child(&window).ok(),
                }
                let _ = webview.evaluate_script(&format!("window.siteBar&&siteBar({})", serde_json::json!(url)));
            }
            Event::UserEvent(e) if e == LOGIN => {
                let lp = lp.clone();
                login = WebViewBuilder::new().with_incognito(true).with_url(valorant::LOGIN_URL).with_bounds(bounds(&window))
                    .with_navigation_handler(move |u| { if u.starts_with(valorant::LOGIN_DONE) { let _ = lp.send_event(LOGIN_DONE.into()); false } else { true } })
                    .build_as_child(&window).ok();
                let _ = webview.evaluate_script(&format!("window.siteBar&&siteBar({})", serde_json::json!(valorant::LOGIN_URL)));
            }
            Event::UserEvent(e) if e == LOGIN_DONE => {
                let jar = login.as_ref().and_then(|l| l.cookies_for_url("https://auth.riotgames.com/").ok()).unwrap_or_default()
                    .iter().map(|c| format!("{}={}", c.name(), c.value())).collect::<Vec<_>>().join("; ");
                login = None;
                // Signed in for the phone website: that sign-in goes there, not into this PC's saved one.
                if let Some(v) = valorant::SITE.lock().unwrap_or_else(|e| e.into_inner()).take() {
                    let _ = webview.evaluate_script("window.siteBar&&siteBar(null)");
                    let p = lp.clone();
                    std::thread::spawn(move || drop(p.send_event(format!("window.siteDone&&siteDone({})", serde_json::json!(valorant::site_send(&v, &jar).err())))));
                    return;
                }
                let r = valorant::web_save(&jar);
                let _ = webview.evaluate_script(&format!("window.siteBar&&siteBar(null);window.riotWeb&&riotWeb({})", serde_json::json!(r.err())));
            }
            Event::UserEvent(e) if e == CLOSE => {
                login = None;
                valorant::SITE.lock().unwrap_or_else(|e| e.into_inner()).take(); // cancelled: a later sign-in must not go to the website
                if let Some(s) = &site {
                    let _ = s.set_visible(false);
                    let _ = s.load_url("about:blank"); // stops video/audio on the hidden page
                }
                let _ = webview.evaluate_script("window.siteBar&&siteBar(null)");
            }
            Event::UserEvent(e) if e == READY => if !tray && !shown { shown = true; window.set_visible(true); window.set_focus(); },
            Event::UserEvent(e) if e == SHOW => {
                shown = true;
                let _ = webview.evaluate_script("window.trayed=false");
                mem_low(&webview, false);
                window.set_visible(true);
                window.set_minimized(false);
                window.set_focus();
            }
            Event::UserEvent(e) if e == QUIT => *flow = ControlFlow::Exit,
            Event::UserEvent(js) => {
                let _ = webview.evaluate_script(&js);
            }
            Event::WindowEvent { event: WindowEvent::Resized(_), .. } => {
                for s in site.iter().chain(&login) {
                    let _ = s.set_bounds(bounds(&window));
                }
            }
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } if cfg!(windows) => {
                window.set_visible(false);
                let _ = webview.evaluate_script("window.trayed=true"); // WebView2 still reports visible: tell the page to stop background refreshes
                mem_low(&webview, true);
            }
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => *flow = ControlFlow::Exit,
            _ => {}
        }
    });
}
