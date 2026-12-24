#![windows_subsystem = "windows"]

mod agent;
mod window;

use agent::Agent;
use std::thread;
use tauri::{Manager, RunEvent};

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            window::show(app);
        }))
        // Its page script would swallow link clicks, because the web app can't call Tauri.
        .plugin(
            tauri_plugin_opener::Builder::new()
                .open_js_links_on_click(false)
                .build(),
        )
        .setup(|app| {
            window::open(app.handle())?;

            // Windows scans Node before its first start, which would freeze the loading screen.
            let app = app.handle().clone();
            thread::spawn(move || match Agent::start(&app) {
                Ok(agent) => {
                    app.manage(agent);
                }
                Err(error) => {
                    window::show_error(&app, &format!("DCC couldn't start its agent: {error:#}"));
                }
            });

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("DCC couldn't start")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                if let Some(agent) = app.try_state::<Agent>() {
                    agent.stop();
                }
            }
        });
}
