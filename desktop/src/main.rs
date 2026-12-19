// Native window around ../index.html + CS2 Game State Integration listener for live match stats.
// skipped: Tauri, async runtime, config files. wry webview + tiny_http on one thread.
#![windows_subsystem = "windows"]

use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder};
use tao::window::WindowBuilder;
use wry::WebViewBuilder;

const ADDR: &str = "127.0.0.1:3417";
const PAGE: &str = include_str!("../../index.html");

fn main() {
    let event_loop = EventLoopBuilder::<String>::with_user_event().build();
    let proxy = event_loop.create_proxy();
    let server = tiny_http::Server::http(ADDR).expect("port 3417 busy");

    // GET serves the page (real origin, so localStorage persists); POST is CS2 GSI.
    std::thread::spawn(move || {
        for mut req in server.incoming_requests() {
            if *req.method() == tiny_http::Method::Post {
                let mut body = String::new();
                let _ = req.as_reader().read_to_string(&mut body);
                // Re-serialize parsed JSON so only data, never script, reaches the webview.
                if let Ok(v) = serde_json::from_str::<serde_json::Value>(&body) {
                    let _ = proxy.send_event(v.to_string());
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
        .with_inner_size(tao::dpi::LogicalSize::new(430.0, 900.0))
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
            Event::UserEvent(json) => {
                let _ = webview.evaluate_script(&format!("window.gsi&&gsi({json})"));
            }
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => *flow = ControlFlow::Exit,
            _ => {}
        }
    });
}
