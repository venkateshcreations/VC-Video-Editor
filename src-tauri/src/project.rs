use crate::paths::*;
use serde_json::{json, Value};
use std::fs;
use std::path::{Path, PathBuf};

fn as_str(v: Option<&Value>) -> String {
    v.and_then(|x| x.as_str()).unwrap_or("").trim().to_string()
}

fn ensure_extension(path: &str, ext: &str) -> String {
    let p = Path::new(path);
    let has = p
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.eq_ignore_ascii_case(ext))
        .unwrap_or(false);
    if has {
        path.to_string()
    } else {
        format!("{}.{}", path, ext)
    }
}

fn validate_project_core(project: &Value) -> Result<(), String> {
    let obj = project
        .as_object()
        .ok_or_else(|| "The project data is not valid.".to_string())?;
    if !obj.get("settings").map(|v| v.is_object()).unwrap_or(false) {
        return Err("The project is missing its settings.".to_string());
    }
    for key in ["tracks", "clips", "media"] {
        if !obj.get(key).map(|v| v.is_array()).unwrap_or(false) {
            return Err(format!("The project is missing its {} list.", key));
        }
    }
    Ok(())
}

pub fn save_project(path: String, mut project: Value) -> Result<Value, String> {
    validate_project_core(&project)?;
    let raw = path.trim().to_string();
    if raw.is_empty() {
        return Err("Choose where to save your project.".to_string());
    }
    let final_path = ensure_extension(&raw, "vcproj");
    let saved_at = now_ms();
    if let Some(obj) = project.as_object_mut() {
        obj.insert("version".to_string(), json!(1));
        obj.insert("savedAt".to_string(), json!(saved_at));
    }
    let text = serde_json::to_string_pretty(&project)
        .map_err(|e| format!("Could not encode the project: {}", e))?;
    write_atomic(Path::new(&final_path), text.as_bytes())?;
    let name = {
        let n = as_str(project.get("name"));
        if n.is_empty() {
            file_stem(&final_path)
        } else {
            n
        }
    };
    Ok(json!({ "path": final_path, "savedAt": saved_at, "name": name }))
}

pub fn load_project(path: String) -> Result<Value, String> {
    let raw = path.trim().to_string();
    if raw.is_empty() {
        return Err("No project file was chosen.".to_string());
    }
    let p = PathBuf::from(&raw);
    let meta = fs::metadata(&p).map_err(|_| {
        "That project file could not be found. It may have been moved or deleted.".to_string()
    })?;
    if meta.len() > 256 * 1024 * 1024 {
        return Err("That project file is too large to open.".to_string());
    }
    let text = fs::read_to_string(&p)
        .map_err(|e| format!("Could not read the project file: {}", e))?;
    let project: Value = serde_json::from_str(&text)
        .map_err(|_| "That file is not a valid VC-Video Editor project.".to_string())?;
    let version = project.get("version").and_then(|v| v.as_u64()).unwrap_or(0);
    if version > 1 {
        return Err(
            "This project was created with a newer version of VC-Video Editor.".to_string(),
        );
    }
    validate_project_core(&project)
        .map_err(|_| "That file is not a valid VC-Video Editor project.".to_string())?;
    Ok(json!({ "path": p.to_string_lossy(), "project": project }))
}

pub fn verify_media_paths(paths: Vec<String>) -> Vec<bool> {
    paths
        .iter()
        .map(|p| {
            let t = p.trim();
            !t.is_empty() && Path::new(t).is_file()
        })
        .collect()
}

fn settings_path() -> PathBuf {
    data_dir().join("settings.json")
}

pub fn get_settings() -> Value {
    fs::read_to_string(settings_path())
        .ok()
        .and_then(|t| serde_json::from_str::<Value>(&t).ok())
        .filter(|v| v.is_object())
        .unwrap_or_else(|| json!({}))
}

pub fn save_settings(settings: Value) -> Result<(), String> {
    if !settings.is_object() {
        return Err("Settings must be an object.".to_string());
    }
    let text = serde_json::to_string_pretty(&settings)
        .map_err(|e| format!("Could not encode settings: {}", e))?;
    write_atomic(&settings_path(), text.as_bytes())
}

fn recent_path() -> PathBuf {
    data_dir().join("recent.json")
}

pub fn get_recent() -> Vec<Value> {
    fs::read_to_string(recent_path())
        .ok()
        .and_then(|t| serde_json::from_str::<Value>(&t).ok())
        .and_then(|v| v.as_array().cloned())
        .unwrap_or_default()
}

pub fn set_recent(items: Vec<Value>) -> Result<(), String> {
    let trimmed: Vec<Value> = items.into_iter().take(30).collect();
    let text = serde_json::to_string_pretty(&Value::Array(trimmed))
        .map_err(|e| format!("Could not encode recent projects: {}", e))?;
    write_atomic(&recent_path(), text.as_bytes())
}

fn safe_autosave_id(raw: &str) -> String {
    let cleaned: String = raw
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .take(64)
        .collect();
    if cleaned.is_empty() {
        "untitled".to_string()
    } else {
        cleaned
    }
}

fn autosave_path(id: &str) -> Result<PathBuf, String> {
    let raw = id.trim();
    let cleaned: String = raw
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .take(64)
        .collect();
    if cleaned.is_empty() || cleaned != raw {
        return Err("Invalid autosave id.".to_string());
    }
    Ok(autosave_dir().join(format!("{}.json", cleaned)))
}

pub fn autosave_project(project: Value) -> Result<Value, String> {
    validate_project_core(&project)?;
    let id = safe_autosave_id(&as_str(project.get("id")));
    let name = {
        let n = as_str(project.get("name"));
        if n.is_empty() {
            "Untitled Project".to_string()
        } else {
            n
        }
    };
    let saved_at = now_ms();
    let wrapper = json!({
        "id": id,
        "name": name,
        "savedAt": saved_at,
        "project": project,
    });
    let text = serde_json::to_string(&wrapper)
        .map_err(|e| format!("Could not encode the autosave: {}", e))?;
    write_atomic(&autosave_dir().join(format!("{}.json", id)), text.as_bytes())?;
    Ok(json!({ "id": id, "savedAt": saved_at }))
}

pub fn list_autosaves() -> Vec<Value> {
    let dir = autosave_dir();
    let mut out: Vec<Value> = Vec::new();
    if let Ok(rd) = fs::read_dir(&dir) {
        for entry in rd.flatten() {
            let p = entry.path();
            let is_json = p
                .extension()
                .and_then(|e| e.to_str())
                .map(|e| e.eq_ignore_ascii_case("json"))
                .unwrap_or(false);
            if !is_json {
                continue;
            }
            let Ok(text) = fs::read_to_string(&p) else { continue };
            let Ok(w) = serde_json::from_str::<Value>(&text) else { continue };
            let proj = w.get("project").cloned().unwrap_or(Value::Null);
            if validate_project_core(&proj).is_err() {
                continue;
            }
            let clips = proj
                .get("clips")
                .and_then(|c| c.as_array())
                .cloned()
                .unwrap_or_default();
            let tracks = proj
                .get("tracks")
                .and_then(|c| c.as_array())
                .cloned()
                .unwrap_or_default();
            let mut duration = 0.0f64;
            for c in &clips {
                let s = c.get("start").and_then(|v| v.as_f64()).unwrap_or(0.0);
                let d = c.get("duration").and_then(|v| v.as_f64()).unwrap_or(0.0);
                if s + d > duration {
                    duration = s + d;
                }
            }
            let saved_at = w.get("savedAt").and_then(|v| v.as_u64()).unwrap_or(0);
            out.push(json!({
                "id": w.get("id").and_then(|v| v.as_str()).unwrap_or(""),
                "name": w.get("name").and_then(|v| v.as_str()).unwrap_or("Untitled Project"),
                "savedAt": saved_at,
                "clipCount": clips.len(),
                "trackCount": tracks.len(),
                "duration": duration,
            }));
        }
    }
    out.sort_by(|a, b| {
        let sa = a.get("savedAt").and_then(|v| v.as_u64()).unwrap_or(0);
        let sb = b.get("savedAt").and_then(|v| v.as_u64()).unwrap_or(0);
        sb.cmp(&sa)
    });
    out
}

pub fn read_autosave(id: String) -> Result<Value, String> {
    let path = autosave_path(&id)?;
    let text = fs::read_to_string(&path)
        .map_err(|_| "That autosave is no longer available.".to_string())?;
    let wrapper: Value = serde_json::from_str(&text)
        .map_err(|_| "That autosave file is damaged and cannot be read.".to_string())?;
    let proj = wrapper.get("project").cloned().unwrap_or(Value::Null);
    validate_project_core(&proj)
        .map_err(|_| "That autosave file is damaged and cannot be read.".to_string())?;
    Ok(wrapper)
}

pub fn delete_autosave(id: String) -> Result<(), String> {
    let path = autosave_path(&id)?;
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("Could not delete the autosave: {}", e))?;
    }
    Ok(())
}
