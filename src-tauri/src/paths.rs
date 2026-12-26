use std::fs;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;
use std::time::{SystemTime, UNIX_EPOCH};

pub fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub fn data_dir() -> PathBuf {
    let base = std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(std::env::temp_dir);
    base.join("VC-Video-Editor")
}

pub fn cache_dir() -> PathBuf {
    data_dir().join("cache")
}

pub fn generated_dir() -> PathBuf {
    data_dir().join("generated")
}

pub fn autosave_dir() -> PathBuf {
    data_dir().join("autosaves")
}

pub fn temp_dir() -> PathBuf {
    cache_dir().join("tmp")
}

pub fn ensure_dir(path: &Path) -> Result<(), String> {
    fs::create_dir_all(path).map_err(|e| format!("Could not create folder {}: {}", path.display(), e))
}

/// FNV-1a 64-bit hash, rendered as 16 hex chars. Used for deterministic cache keys.
pub fn hash_str(s: &str) -> String {
    let mut h: u64 = 0xcbf29ce484222325;
    for b in s.as_bytes() {
        h ^= *b as u64;
        h = h.wrapping_mul(0x100000001b3);
    }
    format!("{:016x}", h)
}

pub fn hash_bytes(bytes: &[u8]) -> String {
    let mut h: u64 = 0xcbf29ce484222325;
    for b in bytes {
        h ^= *b as u64;
        h = h.wrapping_mul(0x100000001b3);
    }
    format!("{:016x}", h)
}

/// Fingerprint of a source file: path + size + modified time.
pub fn file_fingerprint(path: &str) -> String {
    match fs::metadata(path) {
        Ok(m) => {
            let modified = m
                .modified()
                .ok()
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map(|d| d.as_millis())
                .unwrap_or(0);
            format!("{}|{}|{}", path, m.len(), modified)
        }
        Err(_) => format!("{}|missing", path),
    }
}

pub fn write_atomic(path: &Path, bytes: &[u8]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        ensure_dir(parent)?;
    }
    let tmp = path.with_extension(format!(
        "{}.tmp",
        path.extension().and_then(|e| e.to_str()).unwrap_or("bin")
    ));
    fs::write(&tmp, bytes).map_err(|e| format!("Could not write {}: {}", tmp.display(), e))?;
    fs::rename(&tmp, path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        format!("Could not write {}: {}", path.display(), e)
    })
}

pub fn file_stem(path: &str) -> String {
    Path::new(path)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("Untitled")
        .to_string()
}

pub fn file_name(path: &str) -> String {
    Path::new(path)
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("Untitled")
        .to_string()
}

#[derive(Clone, Debug)]
pub struct FfmpegPaths {
    pub ffmpeg: PathBuf,
    pub ffprobe: PathBuf,
}

static FFMPEG: OnceLock<Result<FfmpegPaths, String>> = OnceLock::new();

pub fn ffmpeg_paths() -> Result<FfmpegPaths, String> {
    FFMPEG.get_or_init(resolve_ffmpeg).clone()
}

fn resolve_ffmpeg() -> Result<FfmpegPaths, String> {
    let mut dirs: Vec<PathBuf> = Vec::new();
    if let Ok(dir) = std::env::var("VC_FFMPEG_DIR") {
        dirs.push(PathBuf::from(dir));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(exe_dir) = exe.parent() {
            dirs.push(exe_dir.join("resources").join("ffmpeg"));
            dirs.push(exe_dir.join("ffmpeg"));
            dirs.push(exe_dir.join("resources").join("resources").join("ffmpeg"));
            dirs.push(exe_dir.to_path_buf());
        }
    }
    dirs.push(Path::new(env!("CARGO_MANIFEST_DIR")).join("resources").join("ffmpeg"));
    if let Ok(path_var) = std::env::var("PATH") {
        for p in std::env::split_paths(&path_var) {
            dirs.push(p);
        }
    }
    let exe_name = if cfg!(windows) { "ffmpeg.exe" } else { "ffmpeg" };
    let probe_name = if cfg!(windows) { "ffprobe.exe" } else { "ffprobe" };
    for dir in dirs {
        let ffmpeg = dir.join(exe_name);
        let ffprobe = dir.join(probe_name);
        if ffmpeg.is_file() && ffprobe.is_file() {
            return Ok(FfmpegPaths { ffmpeg, ffprobe });
        }
    }
    Err("The bundled FFmpeg engine could not be found. Please reinstall VC-Video Editor.".to_string())
}

static FFMPEG_VERSION: OnceLock<String> = OnceLock::new();

pub fn ffmpeg_version() -> String {
    FFMPEG_VERSION
        .get_or_init(|| {
            let paths = match ffmpeg_paths() {
                Ok(p) => p,
                Err(_) => return "unavailable".to_string(),
            };
            let out = std::process::Command::new(&paths.ffmpeg)
                .arg("-version")
                .output();
            match out {
                Ok(o) => String::from_utf8_lossy(&o.stdout)
                    .lines()
                    .next()
                    .unwrap_or("FFmpeg")
                    .to_string(),
                Err(_) => "unavailable".to_string(),
            }
        })
        .clone()
}

#[cfg(windows)]
pub fn hide_console_window(cmd: &mut std::process::Command) {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    cmd.creation_flags(CREATE_NO_WINDOW);
}

#[cfg(not(windows))]
pub fn hide_console_window(_cmd: &mut std::process::Command) {}
