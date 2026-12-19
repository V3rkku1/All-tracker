// Native window around ../index.html + live CS2 (Game State Integration) and Valorant (Riot local API).
// skipped: Tauri, async runtime, config files. wry webview + tiny_http on one thread.
#![windows_subsystem = "windows"]

use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder};
use tao::window::WindowBuilder;
use wry::WebViewBuilder;

mod cs2;
mod replays;
mod valorant;

const PORT: u16 = 3417;
const ADDR: &str = "127.0.0.1:3417";
const PAGE: &str = include_str!("../../index.html");

fn main() {
    let event_loop = EventLoopBuilder::<String>::with_user_event().build();
    let proxy = event_loop.create_proxy();
    let server = tiny_http::Server::http(ADDR).expect("port 3417 busy");
    let token = cs2::install(PORT);
    let vp = event_loop.create_proxy();
    valorant::watch(move |js| drop(vp.send_event(js)));

    // /api/replays: replay manager. Other POST: CS2 GSI. GET: the page (real origin, so localStorage persists).
    std::thread::spawn(move || {
        for mut req in server.incoming_requests() {
            let mut body = String::new();
            let _ = req.as_reader().read_to_string(&mut body);
            let url = req.url().to_string();
            if let Some(api) = url.strip_prefix("/api/replays") {
                // Other sites can't send X-AT without a CORS preflight we never answer; Host check stops DNS rebinding.
                let has = |k: &'static str, v: Option<&str>| req.headers().iter().any(|h| h.field.equiv(k) && v.is_none_or(|v| h.value.as_str() == v));
                let resp = if !has("X-AT", None) || !has("Host", Some(ADDR)) {
                    tiny_http::Response::from_string("forbidden").with_status_code(403)
                } else if api.is_empty() {
                    tiny_http::Response::from_string(replays::list().to_string())
                } else {
                    match replays::act(api.trim_start_matches('/'), &body) {
                        Ok(()) => tiny_http::Response::from_string("ok"),
                        Err(e) => tiny_http::Response::from_string(e).with_status_code(400),
                    }
                };
                let _ = req.respond(resp);
            } else if *req.method() == tiny_http::Method::Post {
                // Token check drops fake posts; re-serializing means only data, never script, reaches the webview.
                if let Ok(mut v) = serde_json::from_str::<serde_json::Value>(&body) {
                    if v["auth"]["token"] == token.as_str() {
                        v.as_object_mut().map(|o| o.remove("auth"));
                        let _ = proxy.send_event(format!("window.gsi&&gsi({v})"));
                    }
                }
                let _ = req.respond(tiny_http::Response::empty(200));
            } else {
                let html = tiny_http::Header::from_bytes("Content-Type", "text/html; charset=utf-8").unwrap();
                let _ = req.respond(tiny_http::Response::from_string(PAGE).with_header(html));
            }
        }
    });

    let window = WindowBuilder::new()
        .with_title("All Tracker")
        .with_inner_size(tao::dpi::LogicalSize::new(1180.0, 780.0))
        .with_min_inner_size(tao::dpi::LogicalSize::new(380.0, 600.0))
        .build(&event_loop)
        .unwrap();

    let builder = WebViewBuilder::new().with_url(format!("http://{ADDR}/"));
    #[cfg(not(target_os = "linux"))]
    let webview = builder.build(&window).unwrap();
    #[cfg(target_os = "linux")]
    let webview = {
        use tao::platform::unix::WindowExtUnix;
        use wry::WebViewBuilderExtUnix;
        builder.build_gtk(window.default_vbox().unwrap()).unwrap()
    };

    event_loop.run(move |event, _, flow| {
        *flow = ControlFlow::Wait;
        match event {
            Event::UserEvent(js) => {
                let _ = webview.evaluate_script(&js);
            }
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => *flow = ControlFlow::Exit,
            _ => {}
        }
    });
}
