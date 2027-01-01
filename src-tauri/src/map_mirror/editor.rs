use super::*;
use serde_json::Value;

fn path(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    Ok(config(app)?.with_file_name("map-mirror-editor-v1.json"))
}

fn validate_editor(value: &Value) -> Result<(), String> {
    let error = "Повреждены настройки Map Mirror. Проверьте map-mirror-editor-v1.json";
    let list = value["profiles"].as_array().ok_or(error)?;
    let active = value["active"].as_str().ok_or(error)?;
    let mut ids = std::collections::HashSet::new();
    if list.len() > 64 {
        return Err("Допускается до 64 профилей".into());
    }
    for p in list {
        let id = p["id"].as_str().ok_or(error)?;
        if id.is_empty()
            || !ids.insert(id)
            || p["name"]
                .as_str()
                .is_none_or(|v| v.trim().is_empty() || v.chars().count() > 80)
            || !p["output"].is_object()
            || !p["captureRegion"].is_object()
            || !p["aspectLocked"].is_boolean()
        {
            return Err(error.into());
        }
    }
    if !ids.contains(active) {
        return Err(error.into());
    }
    Ok(())
}

#[tauri::command]
pub fn map_mirror_editor(app: AppHandle, engine: State<Engine>) -> Result<Option<Value>, String> {
    let _guard = engine.files.lock().unwrap();
    let data = match fs::read(path(&app)?) {
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        r => r.map_err(|e| e.to_string())?,
    };
    let value =
        serde_json::from_slice(&data).map_err(|e| format!("Ошибка настроек Map Mirror: {e}"))?;
    validate_editor(&value)?;
    Ok(Some(value))
}

#[tauri::command]
pub fn map_mirror_save_editor(
    app: AppHandle,
    engine: State<Engine>,
    value: Value,
) -> Result<(), String> {
    let _guard = engine.files.lock().unwrap();
    validate_editor(&value)?;
    let bytes = serde_json::to_vec_pretty(&value).map_err(|e| e.to_string())?;
    if bytes.len() > 524288 {
        return Err("Слишком большой файл профилей".into());
    }
    let path = path(&app)?;
    fs::create_dir_all(path.parent().unwrap()).map_err(|e| e.to_string())?;
    let tmp = path.with_extension(format!("{}.tmp", std::process::id()));
    fs::write(&tmp, bytes)
        .and_then(|_| fs::rename(tmp, path))
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn map_mirror_pause(app: AppHandle, engine: State<'_, Engine>) -> Result<(), String> {
    let mut slot = engine.worker.lock().unwrap();
    let prior = engine.status.lock().unwrap().clone();
    if prior.phase != "running" {
        return Err("Нет активного вывода".into());
    }
    stop(&mut slot);
    let status = {
        let mut current = engine.status.lock().unwrap();
        *current = Status {
            revision: current.revision + 1,
            phase: "paused".into(),
            profile: prior.profile,
            ..Status::default()
        };
        current.clone()
    };
    let _ = app.emit_to("main", "map-mirror-status", status);
    Ok(())
}

#[test]
fn broken_editor() {
    assert!(validate_editor(&serde_json::json!({"profiles":[],"active":"lost"})).is_err());
}
