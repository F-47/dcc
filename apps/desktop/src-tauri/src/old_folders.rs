use std::fs;
use tauri::{AppHandle, Manager};

const OLD_IDENTIFIER: &str = "dev.dcc.desktop";

/// The window's own settings. Without them, the app only forgets things like panel sizes.
pub fn rename(app: &AppHandle) {
    let path = app.path();
    let folders = [
        path.data_dir(),
        path.local_data_dir(),
        path.config_dir(),
        path.cache_dir(),
    ];

    for folder in folders.into_iter().flatten() {
        let new = folder.join(&app.config().identifier);
        if !new.exists() {
            let _ = fs::rename(folder.join(OLD_IDENTIFIER), new);
        }
    }
}
