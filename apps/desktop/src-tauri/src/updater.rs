use crate::agent;
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use tauri::async_runtime::block_on;
use tauri::AppHandle;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
use tauri_plugin_updater::{Update, UpdaterExt};

const UNRELEASED_VERSION: &str = "0.0.0";

static IS_CHECKING: AtomicBool = AtomicBool::new(false);

pub fn check_on_start(app: &AppHandle) {
    if app.package_info().version.to_string() != UNRELEASED_VERSION {
        check(app, false);
    }
}

/// Nobody asked for the check on start, so it stays silent unless there is an update.
pub fn check(app: &AppHandle, is_requested: bool) {
    if IS_CHECKING.swap(true, Ordering::Relaxed) {
        return;
    }

    let app = app.clone();
    thread::spawn(move || {
        match find_update(&app) {
            Ok(Some(update)) => offer(&app, &update),
            Ok(None) if is_requested => {
                tell(&app, "DevEye is up to date.", MessageDialogKind::Info);
            }
            Err(error) if is_requested => tell(
                &app,
                &format!("DevEye couldn't check for updates: {error}"),
                MessageDialogKind::Error,
            ),
            _ => {}
        }
        IS_CHECKING.store(false, Ordering::Relaxed);
    });
}

fn find_update(app: &AppHandle) -> tauri_plugin_updater::Result<Option<Update>> {
    let exiting_app = app.clone();
    let updater = app
        .updater_builder()
        // Windows can't replace files that the agent or its terminals still run, and this exit skips `RunEvent::Exit`.
        .on_before_exit(move || {
            agent::stop(&exiting_app);
            exiting_app.cleanup_before_exit();
        })
        .build()?;

    block_on(updater.check())
}

fn offer(app: &AppHandle, update: &Update) {
    let is_accepted = app
        .dialog()
        .message(format!(
            "DevEye {} is available. You have {}.\n\nDevEye downloads it, then restarts. That closes all terminals and dev servers started from DevEye.",
            update.version, update.current_version
        ))
        .title("Update DevEye?")
        .buttons(MessageDialogButtons::OkCancelCustom(
            "Update".to_owned(),
            "Later".to_owned(),
        ))
        .blocking_show();
    if !is_accepted {
        return;
    }

    if let Err(error) = block_on(update.download_and_install(|_, _| {}, || {})) {
        tell(
            app,
            &format!("DevEye couldn't install the update: {error}"),
            MessageDialogKind::Error,
        );
        if agent::is_running() {
            return;
        }
    }
    app.restart();
}

fn tell(app: &AppHandle, message: &str, kind: MessageDialogKind) {
    app.dialog()
        .message(message)
        .title("DevEye")
        .kind(kind)
        .blocking_show();
}
