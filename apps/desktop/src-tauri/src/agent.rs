use crate::alert::{self, Alert};
use crate::window;
use anyhow::Context;
use serde::Deserialize;
use std::fs::{self, File};
use std::io::{self, BufRead, BufReader, Write};
use std::path::PathBuf;
use std::process::{Child, ChildStdin, ChildStdout, Command, Stdio};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager, Url};

const MESSAGE_PREFIX: &str = "DEVEYE_DESKTOP ";
const STOP_TIMEOUT: Duration = Duration::from_secs(10);

static IS_RUNNING: AtomicBool = AtomicBool::new(false);
static IS_STOPPING: AtomicBool = AtomicBool::new(false);
static RUNNING_TERMINALS: AtomicUsize = AtomicUsize::new(0);

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
enum Message {
    Url(Url),
    Error(String),
    Terminals(usize),
    PickFolder(PathBuf),
    Alert(Alert),
}

pub fn is_running() -> bool {
    IS_RUNNING.load(Ordering::Relaxed)
}

pub fn running_terminals() -> usize {
    RUNNING_TERMINALS.load(Ordering::Relaxed)
}

pub fn stop(app: &AppHandle) {
    if let Some(agent) = app.try_state::<Agent>() {
        agent.stop();
    }
}

pub struct Agent {
    child: Mutex<Child>,
    stdin: Mutex<Option<ChildStdin>>,
}

impl Agent {
    pub fn start(app: &AppHandle) -> anyhow::Result<Self> {
        // Node can't load modules from the \\?\ paths Tauri returns on Windows.
        let resources = dunce::simplified(&app.path().resource_dir()?).join("agent");
        let folder = resources.join("apps").join("agent");
        let node = resources.join(if cfg!(windows) { "node.exe" } else { "node" });

        let log_folder = app.path().app_log_dir()?;
        fs::create_dir_all(&log_folder)
            .with_context(|| format!("can't create {}", log_folder.display()))?;
        let log_file = log_folder.join("agent.log");
        let log = File::create(&log_file)
            .with_context(|| format!("can't write {}", log_file.display()))?;

        let mut command = Command::new(&node);
        command
            .arg(folder.join("dist").join("src").join("main.js"))
            .arg("--desktop")
            .current_dir(&folder)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(log.try_clone()?);

        // Settings meant for the user's own projects must not reach DevEye.
        if !cfg!(debug_assertions) {
            for name in ["DATABASE_URL", "PORT", "CORS_ORIGINS"] {
                command.env_remove(name);
            }
        }

        #[cfg(target_os = "linux")]
        leave_app_image(&mut command);

        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            command.creation_flags(CREATE_NO_WINDOW);
        }

        let mut child = command
            .spawn()
            .with_context(|| format!("can't run {}", node.display()))?;
        IS_RUNNING.store(true, Ordering::Relaxed);
        let stdin = child.stdin.take();
        if let Some(stdout) = child.stdout.take() {
            let app = app.clone();
            thread::spawn(move || follow_output(&app, stdout, log));
        }

        Ok(Self {
            child: Mutex::new(child),
            stdin: Mutex::new(stdin),
        })
    }

    fn answer_folder(&self, folder: Option<&str>) {
        if let Some(stdin) = self.stdin.lock().unwrap().as_mut() {
            let _ = writeln!(stdin, "{}", serde_json::json!({ "folder": folder }));
        }
    }

    /// Without "quit", closing its input stops the agent and its dev servers but keeps terminals open.
    fn stop(&self) {
        IS_STOPPING.store(true, Ordering::Relaxed);
        if let Some(mut stdin) = self.stdin.lock().unwrap().take() {
            let _ = stdin.write_all(b"\"quit\"\n");
        }

        let mut child = self.child.lock().unwrap();
        let deadline = Instant::now() + STOP_TIMEOUT;
        while Instant::now() < deadline {
            if !matches!(child.try_wait(), Ok(None)) {
                return;
            }
            thread::sleep(Duration::from_millis(50));
        }
        let _ = child.kill();
    }
}

/// An `AppImage` points libraries, Python and more at its own files, which would break the user's programs.
#[cfg(target_os = "linux")]
fn leave_app_image(command: &mut Command) {
    let Ok(app_folder) = std::env::var("APPDIR") else {
        return;
    };

    for name in [
        "APPIMAGE",
        "GDK_BACKEND",
        "GTK_THEME",
        "PYTHONDONTWRITEBYTECODE",
    ] {
        command.env_remove(name);
    }
    for (name, value) in std::env::vars_os() {
        let Some(value) = value.to_str().filter(|value| value.contains(&app_folder)) else {
            continue;
        };
        let kept: Vec<_> = value
            .split(':')
            .filter(|path| !path.is_empty() && !path.starts_with(&app_folder))
            .collect();

        if kept.is_empty() {
            command.env_remove(name);
        } else {
            command.env(name, kept.join(":"));
        }
    }
}

fn follow_output(app: &AppHandle, stdout: ChildStdout, mut log: File) {
    let mut has_reported_error = false;

    for line in lines(stdout) {
        match line.strip_prefix(MESSAGE_PREFIX).map(serde_json::from_str) {
            Some(Ok(Message::Url(url))) => window::show_agent(app, url),
            Some(Ok(Message::Error(message))) => {
                has_reported_error = true;
                window::show_error(app, &message);
            }
            Some(Ok(Message::Terminals(count))) => {
                RUNNING_TERMINALS.store(count, Ordering::Relaxed);
            }
            Some(Ok(Message::PickFolder(start))) => {
                let agent_app = app.clone();
                window::pick_folder(app, &start, move |folder| {
                    if let Some(agent) = agent_app.try_state::<Agent>() {
                        agent.answer_folder(folder.as_deref());
                    }
                });
            }
            Some(Ok(Message::Alert(alert))) => alert::show(app, alert),
            Some(Err(error)) => {
                // The error text would include the sign-in link.
                let _ = writeln!(log, "Unreadable agent message: {:?}", error.classify());
            }
            None => {
                let _ = writeln!(log, "{line}");
            }
        }
    }

    IS_RUNNING.store(false, Ordering::Relaxed);
    RUNNING_TERMINALS.store(0, Ordering::Relaxed);

    if !has_reported_error && !IS_STOPPING.load(Ordering::Relaxed) {
        window::show_error(
            app,
            "DevEye stopped unexpectedly. Close this window and start it again.",
        );
    }
}

fn lines(stdout: ChildStdout) -> impl Iterator<Item = String> {
    BufReader::new(stdout)
        .split(b'\n')
        .map_while(io::Result::ok)
        .map(|line| String::from_utf8_lossy(&line).trim_end().to_owned())
}
