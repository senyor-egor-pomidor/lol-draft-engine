mod desktop;
mod gpu;
mod metrics;
mod model;
mod renderer;
use model::*;
use serde::Serialize;
use std::{
    fs,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    thread,
};
use tauri::{AppHandle, Emitter, Manager, State};

#[derive(Clone, Serialize)]
pub struct Status {
    revision: u64,
    phase: String,
    error: Option<String>,
    profile: Option<Profile>,
    stats: Option<Stats>,
}
impl Default for Status {
    fn default() -> Self {
        Self {
            revision: 0,
            phase: "idle".into(),
            error: None,
            profile: None,
            stats: None,
        }
    }
}
type Worker = (Arc<AtomicBool>, thread::JoinHandle<()>);
#[derive(Default)]
pub struct Engine {
    worker: Mutex<Option<Worker>>,
    status: Arc<Mutex<Status>>,
    files: Mutex<()>,
    closing: AtomicBool,
}
fn stop(worker: &mut Option<Worker>) {
    if let Some((cancel, join)) = worker.take() {
        cancel.store(true, Ordering::Release);
        let _ = join.join();
    }
}
impl Engine {
    pub fn shutdown(&self) {
        self.closing.store(true, Ordering::Release);
        stop(&mut self.worker.lock().unwrap());
    }
}
pub(super) struct Session {
    app: Option<AppHandle>,
    status: Arc<Mutex<Status>>,
    cancel: Arc<AtomicBool>,
    profile: Option<Profile>,
}
impl Session {
    fn stopped(&self) -> bool {
        self.cancel.load(Ordering::Acquire)
    }
    fn report(&self, phase: &str, error: Option<String>, stats: Option<Stats>) {
        let snapshot = {
            let mut s = self.status.lock().unwrap();
            *s = Status {
                revision: s.revision + 1,
                phase: phase.into(),
                error,
                profile: if phase == "idle" {
                    None
                } else {
                    self.profile.clone()
                },
                stats,
            };
            s.clone()
        };
        if let Some(app) = &self.app {
            let _ = app.emit_to("main", "map-mirror-status", &snapshot);
        }
        #[cfg(test)]
        if self.app.is_none() {
            println!("SAMPLE {}", serde_json::to_string(&snapshot).unwrap());
        }
    }
}
fn launch(
    app: AppHandle,
    engine: &Engine,
    profile: Option<Profile>,
    task: impl FnOnce(&Session) -> Result<(), String> + Send + 'static,
) -> Result<(), String> {
    let mut slot = engine.worker.lock().unwrap();
    if engine.closing.load(Ordering::Acquire) {
        return Err("Приложение закрывается".into());
    }
    if profile.is_none() && slot.as_ref().is_some_and(|(_, j)| !j.is_finished()) {
        return Err("Сначала остановите вывод".into());
    }
    stop(&mut slot);
    let cancel = Arc::new(AtomicBool::new(false));
    let session = Session {
        app: Some(app),
        status: engine.status.clone(),
        cancel: cancel.clone(),
        profile,
    };
    let join = thread::Builder::new()
        .name("map-mirror".into())
        .spawn(move || {
            session.report(
                if session.profile.is_some() {
                    "starting"
                } else {
                    "selecting"
                },
                None,
                None,
            );
            let result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
                let _desktop = desktop::Desktop::enter()?;
                task(&session)
            }))
            .unwrap_or_else(|_| Err("Сбой потока Map Mirror".into()));
            match result {
                Err(e) if !session.stopped() => session.report("error", Some(e), None),
                _ => session.report("idle", None, None),
            }
        })
        .map_err(|e| e.to_string())?;
    *slot = Some((cancel, join));
    Ok(())
}

#[tauri::command]
pub fn map_mirror_status(engine: State<Engine>) -> Status {
    engine.status.lock().unwrap().clone()
}
#[tauri::command]
pub async fn map_mirror_monitors() -> Result<Vec<Monitor>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let _desktop = desktop::Desktop::enter()?;
        Ok(desktop::screens()?.into_iter().map(|s| s.info).collect())
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
pub async fn map_mirror_start(
    app: AppHandle,
    engine: State<'_, Engine>,
    profile: Profile,
) -> Result<(), String> {
    profile.validate()?;
    launch(app, &engine, Some(profile), gpu::run)
}
#[tauri::command]
pub async fn map_mirror_stop(app: AppHandle, engine: State<'_, Engine>) -> Result<(), String> {
    let mut slot = engine.worker.lock().unwrap();
    stop(&mut slot);
    let status = {
        let mut current = engine.status.lock().unwrap();
        if current.phase == "idle" {
            return Ok(());
        }
        *current = Status {
            revision: current.revision + 1,
            ..Status::default()
        };
        current.clone()
    };
    let _ = app.emit_to("main", "map-mirror-status", status);
    Ok(())
}
#[tauri::command]
pub async fn map_mirror_select(
    app: AppHandle,
    engine: State<'_, Engine>,
    source: String,
    square: bool,
) -> Result<Rect, String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    launch(app, &engine, None, move |s| {
        let r = desktop::select(s, &source, square);
        let _ = tx.send(r);
        Ok(())
    })?;
    rx.await
        .map_err(|_| "Не удалось открыть выделение".to_string())?
}
fn config(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    Ok(app
        .path()
        .app_config_dir()
        .map_err(|e| e.to_string())?
        .join("map-mirror-v1.json"))
}
fn read(path: &std::path::Path) -> Result<Vec<Profile>, String> {
    let data = match fs::read(path) {
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(vec![]),
        other => other.map_err(|e| e.to_string())?,
    };
    let profiles: Vec<Profile> =
        serde_json::from_slice(&data).map_err(|e| format!("Ошибка файла профилей: {e}"))?;
    validate(&profiles)?;
    Ok(profiles)
}
fn save(path: &std::path::Path, profiles: &[Profile]) -> Result<(), String> {
    validate(profiles)?;
    fs::create_dir_all(path.parent().unwrap()).map_err(|e| e.to_string())?;
    let tmp = path.with_extension(format!("{}.tmp", std::process::id()));
    fs::write(
        &tmp,
        serde_json::to_vec_pretty(profiles).map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())?;
    fs::rename(tmp, path).map_err(|e| e.to_string())
}
#[tauri::command]
pub fn map_mirror_profiles(app: AppHandle, engine: State<Engine>) -> Result<Vec<Profile>, String> {
    let _guard = engine.files.lock().unwrap();
    read(&config(&app)?)
}
#[tauri::command]
pub fn map_mirror_save(
    app: AppHandle,
    engine: State<Engine>,
    profiles: Vec<Profile>,
) -> Result<(), String> {
    let _guard = engine.files.lock().unwrap();
    save(&config(&app)?, &profiles)
}

#[cfg(test)]
mod tests;

#[cfg(test)]
mod bench;
pub mod editor;
