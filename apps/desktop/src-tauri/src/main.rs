#![windows_subsystem = "windows"]

mod agent;
mod alert;
mod old_folders;
mod tray;
mod updater;
mod window;

use agent::Agent;
use std::thread;
use tauri::{Manager, RunEvent, WindowEvent};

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
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                // Without a running agent there is nothing to keep in the tray.
                if agent::is_running() {
                    api.prevent_close();
                    if tray::is_visible() {
                        window::hide(window.app_handle());
                    } else {
                        tray::ask_to_quit(window.app_handle());
                    }
                }
            }
        })
        .setup(|app| {
            old_folders::rename(app.handle());
            window::open(app.handle())?;
            tray::add(app.handle())?;
            #[cfg(windows)]
            alert::register(app.handle())?;
            updater::check_on_start(app.handle());

            // Windows scans Node before its first start, which would freeze the loading screen.
            let app = app.handle().clone();
            thread::spawn(move || match Agent::start(&app) {
                Ok(agent) => {
                    app.manage(agent);
                }
                Err(error) => {
                    window::show_error(
                        &app,
                        &format!("DevEye couldn't start its agent: {error:#}"),
                    );
                }
            });

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("DevEye couldn't start")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                agent::stop(app);
            }
        });
}
