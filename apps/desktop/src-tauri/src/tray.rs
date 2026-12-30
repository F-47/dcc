use crate::{agent, updater, window};
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::AppHandle;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};

static IS_ASKING: AtomicBool = AtomicBool::new(false);

pub fn add(app: &AppHandle) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Open DevEye", true, None::<&str>)?;
    let update = MenuItem::with_id(app, "update", "Check for updates", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit DevEye", true, None::<&str>)?;

    let mut tray = TrayIconBuilder::new()
        .tooltip("DevEye")
        .menu(&Menu::with_items(app, &[&open, &update, &quit])?)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "open" => window::show(app),
            "update" => updater::check(app, true),
            "quit" => ask_to_quit(app),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                window::show(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;

    Ok(())
}

/// GNOME shows no tray without an extension, so a hidden window would leave no way to quit.
#[cfg(target_os = "linux")]
pub fn is_visible() -> bool {
    let has_tray = || {
        let bus = zbus::blocking::Connection::session()?;
        let name = "org.kde.StatusNotifierWatcher".try_into()?;
        zbus::blocking::fdo::DBusProxy::new(&bus)?
            .name_has_owner(name)
            .map_err(zbus::Error::from)
    };
    has_tray().unwrap_or(false)
}

#[cfg(not(target_os = "linux"))]
pub fn is_visible() -> bool {
    true
}

pub fn ask_to_quit(app: &AppHandle) {
    let terminals = agent::running_terminals();
    if terminals == 0 {
        return quit(app);
    }
    if IS_ASKING.swap(true, Ordering::Relaxed) {
        return;
    }

    let running = if terminals == 1 {
        "1 terminal is".to_owned()
    } else {
        format!("{terminals} terminals are")
    };
    let handle = app.clone();
    app.dialog()
        .message(format!(
            "{running} still running. Quitting closes all terminals and dev servers started from DevEye."
        ))
        .title("Quit DevEye?")
        .kind(MessageDialogKind::Warning)
        .buttons(MessageDialogButtons::OkCancelCustom(
            "Quit".to_owned(),
            "Cancel".to_owned(),
        ))
        .show(move |is_confirmed| {
            IS_ASKING.store(false, Ordering::Relaxed);
            if is_confirmed {
                quit(&handle);
            }
        });
}

fn quit(app: &AppHandle) {
    window::hide(app);
    app.exit(0);
}
