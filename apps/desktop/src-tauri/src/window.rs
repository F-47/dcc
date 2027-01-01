use std::path::Path;
use std::sync::{Once, OnceLock};
use tauri::webview::{Color, NewWindowResponse, PageLoadEvent};
use tauri::{AppHandle, Manager, Theme, Url, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

const LABEL: &str = "main";

// `WebviewWindow::url` is still about:blank right after the window is built.
const START_PAGE: &str = if cfg!(windows) {
    "http://tauri.localhost"
} else {
    "tauri://localhost"
};

const DARK_BACKGROUND: Color = Color(11, 18, 36, 255);
const LIGHT_BACKGROUND: Color = Color(245, 247, 252, 255);

static AGENT: OnceLock<Url> = OnceLock::new();
static FIRST_PAGE: Once = Once::new();

pub fn open(app: &AppHandle) -> tauri::Result<()> {
    let navigation_app = app.clone();
    let link_app = app.clone();

    let window = WebviewWindowBuilder::new(app, LABEL, WebviewUrl::default())
        .title("DevEye")
        .inner_size(1280.0, 800.0)
        .min_inner_size(640.0, 400.0)
        .decorations(false)
        .initialization_script(include_str!("window-controls.js"))
        .background_color(DARK_BACKGROUND)
        // Shown once the loading screen is drawn, so nobody sees an empty window.
        .visible(false)
        .on_page_load(|window, page| {
            if page.event() == PageLoadEvent::Finished {
                FIRST_PAGE.call_once(|| show(window.app_handle()));
            }
        })
        // Without this, Tauri takes over drag and drop from the web app.
        .disable_drag_drop_handler()
        .on_navigation(move |url| {
            let is_own = is_own_page(url);
            if !is_own {
                open_in_browser(&navigation_app, url);
            }
            is_own
        })
        .on_new_window(move |url, _| {
            open_in_browser(&link_app, &url);
            NewWindowResponse::Deny
        });

    // A normal scrollbar would push the window buttons out of the corner.
    #[cfg(windows)]
    let window = window.scroll_bar_style(tauri::webview::ScrollBarStyle::FluentOverlay);

    let window = window.build()?;
    if window.theme()? == Theme::Light {
        window.set_background_color(Some(LIGHT_BACKGROUND))?;
    }

    Ok(())
}

pub fn show_agent(app: &AppHandle, url: Url) {
    let _ = AGENT.set(url.clone());
    navigate(app, url);
}

pub fn show_error(app: &AppHandle, message: &str) {
    if let Ok(mut url) = Url::parse(START_PAGE) {
        url.query_pairs_mut().append_pair("error", message);
        navigate(app, url);
    }
    // The window may be hidden in the tray.
    if FIRST_PAGE.is_completed() {
        show(app);
    }
}

pub fn hide(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(LABEL) {
        // Otherwise the page still counts as visible and sends no alerts.
        let _ = window.as_ref().hide();
        let _ = window.hide();
    }
}

pub fn show(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(LABEL) {
        let _ = window.as_ref().show();
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

pub fn open_terminal(app: &AppHandle, session_id: &str) {
    show(app);
    if let Some(window) = app.get_webview_window(LABEL) {
        let detail = serde_json::json!({ "detail": session_id });
        let _ = window.eval(format!(
            "dispatchEvent(new CustomEvent('deveye:open-terminal', {detail}))"
        ));
    }
}

pub fn pick_folder(
    app: &AppHandle,
    start: &Path,
    on_done: impl FnOnce(Option<String>) + Send + 'static,
) {
    let mut dialog = app.dialog().file().set_title("Choose a folder");
    if start.is_dir() {
        dialog = dialog.set_directory(start);
    }
    if let Some(window) = app.get_webview_window(LABEL) {
        dialog = dialog.set_parent(&window);
    }

    dialog.pick_folder(|folder| {
        let path = folder.and_then(|folder| folder.into_path().ok());
        on_done(path.map(|path| path.to_string_lossy().into_owned()));
    });
}

fn navigate(app: &AppHandle, url: Url) {
    if let Some(window) = app.get_webview_window(LABEL) {
        let _ = window.navigate(url);
    }
}

fn is_own_page(url: &Url) -> bool {
    url.as_str().starts_with(&format!("{START_PAGE}/"))
        || AGENT
            .get()
            .is_some_and(|agent| url.origin() == agent.origin())
}

fn open_in_browser(app: &AppHandle, url: &Url) {
    if matches!(url.scheme(), "http" | "https") {
        let _ = app.opener().open_url(url.as_str(), None::<&str>);
    }
}
