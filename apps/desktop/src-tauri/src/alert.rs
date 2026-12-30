use crate::window;
use serde::Deserialize;
use tauri::AppHandle;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Alert {
    title: String,
    body: String,
    session_id: String,
}

/// Not notify-rust, which misses clicks once the alert has moved to the notification center.
#[cfg(windows)]
pub fn show(app: &AppHandle, alert: Alert) {
    use tauri_winrt_notification::Toast;

    let Alert {
        title,
        body,
        session_id,
    } = alert;
    let click_app = app.clone();
    let _ = Toast::new(&app.config().identifier)
        .title(&title)
        .text1(&body)
        .on_activated(move |_| {
            window::open_terminal(&click_app, &session_id);
            Ok(())
        })
        .show();
}

#[cfg(not(windows))]
pub fn show(app: &AppHandle, alert: Alert) {
    use notify_rust::{Notification, NotificationResponse};

    let app = app.clone();
    std::thread::spawn(move || {
        let shown = Notification::new()
            .appname("DevEye")
            .icon("deveye")
            .summary(&alert.title)
            .body(&alert.body)
            .action("default", "Open")
            .show();

        if let Ok(shown) = shown {
            let _ = shown.wait_for_response(|response: &NotificationResponse| {
                if matches!(
                    response,
                    NotificationResponse::Default | NotificationResponse::Action(_)
                ) {
                    window::open_terminal(&app, &alert.session_id);
                }
            });
        }
    });
}

/// Windows drops notifications from apps it doesn't know, which includes a copy that was never installed.
#[cfg(windows)]
pub fn register(app: &AppHandle) -> windows_registry::Result<()> {
    windows_registry::CURRENT_USER
        .create(format!(
            r"Software\Classes\AppUserModelId\{}",
            app.config().identifier
        ))?
        .set_string("DisplayName", "DevEye")
}
