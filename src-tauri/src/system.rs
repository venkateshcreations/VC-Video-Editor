use crate::paths::*;
use serde_json::{json, Value};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

pub fn dir_size(path: &Path) -> u64 {
    let mut total = 0u64;
    let Ok(rd) = fs::read_dir(path) else {
        return 0;
    };
    for entry in rd.flatten() {
        let p = entry.path();
        let Ok(ft) = entry.file_type() else { continue };
        if ft.is_dir() {
            total = total.saturating_add(dir_size(&p));
        } else if let Ok(m) = entry.metadata() {
            total = total.saturating_add(m.len());
        }
    }
    total
}

pub fn app_info() -> Value {
    let ready = ffmpeg_paths().is_ok();
    json!({
        "appName": "VC-Video Editor",
        "appVersion": env!("CARGO_PKG_VERSION"),
        "os": std::env::consts::OS,
        "arch": std::env::consts::ARCH,
        "ffmpegReady": ready,
        "ffmpegVersion": if ready { ffmpeg_version() } else { "unavailable".to_string() },
        "dataDir": data_dir().to_string_lossy(),
        "cacheDir": cache_dir().to_string_lossy(),
        "generatedDir": generated_dir().to_string_lossy(),
        "autosaveDir": autosave_dir().to_string_lossy(),
    })
}

pub fn cache_usage() -> Value {
    let c = cache_dir();
    json!({
        "cacheBytes": dir_size(&c),
        "thumbsBytes": dir_size(&c.join("thumbs")),
        "waveformsBytes": dir_size(&c.join("waveforms")),
        "proxiesBytes": dir_size(&c.join("proxies")),
        "tmpBytes": dir_size(&c.join("tmp")),
        "generatedBytes": dir_size(&generated_dir()),
        "autosavesBytes": dir_size(&autosave_dir()),
        "dataBytes": dir_size(&data_dir()),
    })
}

pub fn clear_cache() -> Result<Value, String> {
    let c = cache_dir();
    let before = dir_size(&c);
    for sub in ["thumbs", "waveforms", "proxies", "tmp"] {
        let dir = c.join(sub);
        if dir.exists() && fs::remove_dir_all(&dir).is_err() {
            if let Ok(rd) = fs::read_dir(&dir) {
                for e in rd.flatten() {
                    let p = e.path();
                    if p.is_dir() {
                        let _ = fs::remove_dir_all(&p);
                    } else {
                        let _ = fs::remove_file(&p);
                    }
                }
            }
        }
        let _ = ensure_dir(&dir);
    }
    let after = dir_size(&c);
    Ok(json!({
        "freedBytes": before.saturating_sub(after),
        "usage": cache_usage(),
    }))
}

pub fn path_exists(path: String) -> bool {
    let t = path.trim();
    !t.is_empty() && Path::new(t).exists()
}

#[cfg(windows)]
pub fn reveal_path(path: String) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    let raw = path.trim().to_string();
    if raw.is_empty() {
        return Err("There is no file to show.".to_string());
    }
    let p = PathBuf::from(&raw);
    if p.is_dir() {
        Command::new("explorer.exe")
            .arg(&p)
            .spawn()
            .map_err(|e| format!("Could not open File Explorer: {}", e))?;
        return Ok(());
    }
    if p.is_file() {
        Command::new("explorer.exe")
            .raw_arg(format!("/select,\"{}\"", p.display()))
            .spawn()
            .map_err(|e| format!("Could not open File Explorer: {}", e))?;
        return Ok(());
    }
    if let Some(parent) = p.parent() {
        if !parent.as_os_str().is_empty() && parent.is_dir() {
            Command::new("explorer.exe")
                .arg(parent)
                .spawn()
                .map_err(|e| format!("Could not open File Explorer: {}", e))?;
            return Ok(());
        }
    }
    Err("That file or folder no longer exists.".to_string())
}

#[cfg(not(windows))]
pub fn reveal_path(_path: String) -> Result<(), String> {
    Err("Revealing files is only supported on Windows.".to_string())
}

#[cfg(windows)]
pub fn open_path(path: String) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    let raw = path.trim().to_string();
    if raw.is_empty() {
        return Err("There is no file to open.".to_string());
    }
    if !Path::new(&raw).exists() {
        return Err("That file or folder no longer exists.".to_string());
    }
    let safe = raw.replace('"', "");
    let mut cmd = Command::new("cmd");
    cmd.raw_arg(format!("/C start \"\" \"{}\"", safe));
    hide_console_window(&mut cmd);
    cmd.spawn()
        .map(|_| ())
        .map_err(|e| format!("Could not open the file: {}", e))
}

#[cfg(not(windows))]
pub fn open_path(_path: String) -> Result<(), String> {
    Err("Opening files is only supported on Windows.".to_string())
}
