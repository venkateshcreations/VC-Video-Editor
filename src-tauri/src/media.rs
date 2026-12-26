use crate::paths::*;
use base64::{engine::general_purpose::STANDARD, Engine as _};
use serde::Serialize;
use serde_json::Value;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

const IMAGE_EXTS: &[&str] = &["png", "jpg", "jpeg", "webp", "bmp"];

fn ext_lower(path: &str) -> String {
    Path::new(path)
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase()
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct MediaInfo {
    pub path: String,
    pub name: String,
    pub kind: String,
    pub duration: f64,
    pub width: u32,
    pub height: u32,
    pub fps: f64,
    pub video_codec: String,
    pub audio_codec: String,
    pub container: String,
    pub has_audio: bool,
    pub has_video: bool,
    pub file_size: u64,
    pub bitrate: u64,
    pub sample_rate: u32,
    pub channels: u32,
    pub web_playable: bool,
    pub rotation: f64,
}

pub fn run_capture(program: &Path, args: &[String]) -> Result<(i32, String, String), String> {
    let mut cmd = Command::new(program);
    cmd.args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    hide_console_window(&mut cmd);
    let out = cmd
        .output()
        .map_err(|e| format!("Failed to launch {}: {}", program.display(), e))?;
    Ok((
        out.status.code().unwrap_or(-1),
        String::from_utf8_lossy(&out.stdout).to_string(),
        String::from_utf8_lossy(&out.stderr).to_string(),
    ))
}

pub fn tail(s: &str, n: usize) -> String {
    let t = s.trim();
    let count = t.chars().count();
    if count <= n {
        t.to_string()
    } else {
        t.chars().skip(count - n).collect()
    }
}

pub fn ffmpeg_ok(paths: &FfmpegPaths, args: &[String]) -> Result<(), String> {
    let (code, _o, e) = run_capture(&paths.ffmpeg, args)?;
    if code == 0 {
        Ok(())
    } else {
        Err(format!("FFmpeg failed: {}", tail(&e, 400)))
    }
}

fn parse_fps(s: &str) -> f64 {
    let v = if let Some((a, b)) = s.split_once('/') {
        let a: f64 = a.trim().parse().unwrap_or(0.0);
        let b: f64 = b.trim().parse().unwrap_or(0.0);
        if b.abs() < 1e-9 {
            0.0
        } else {
            a / b
        }
    } else {
        s.trim().parse().unwrap_or(0.0)
    };
    if v.is_finite() && v > 0.0 && v <= 240.0 {
        v
    } else {
        0.0
    }
}

fn json_f64(v: Option<&Value>) -> f64 {
    match v {
        Some(Value::Number(n)) => n.as_f64().unwrap_or(0.0),
        Some(Value::String(s)) => s.trim().parse().unwrap_or(0.0),
        _ => 0.0,
    }
}

fn rotation_of(vstream: &Value, tags: Option<&Value>) -> f64 {
    let mut rot = 0.0;
    if let Some(list) = vstream.get("side_data_list").and_then(|v| v.as_array()) {
        for item in list {
            if let Some(r) = item.get("rotation") {
                let rv = json_f64(Some(r));
                if rv.abs() > 0.01 {
                    rot = rv;
                }
            }
        }
    }
    if rot.abs() < 0.01 {
        if let Some(r) = tags.and_then(|t| t.get("rotate")) {
            rot = json_f64(Some(r));
        }
    }
    rot
}

pub fn probe(path: &str) -> Result<MediaInfo, String> {
    let p = Path::new(path);
    if !p.is_file() {
        return Err(format!("File not found: {}", path));
    }
    let paths = ffmpeg_paths()?;
    let args: Vec<String> = vec![
        "-v".into(),
        "error".into(),
        "-print_format".into(),
        "json".into(),
        "-show_format".into(),
        "-show_streams".into(),
        path.to_string(),
    ];
    let (code, out, err) = run_capture(&paths.ffprobe, &args)?;
    if code != 0 && out.trim().is_empty() {
        return Err(format!(
            "Could not read \"{}\". It may be corrupted or an unsupported format. {}",
            file_name(path),
            tail(&err, 180)
        ));
    }
    let v: Value = serde_json::from_str(&out).map_err(|_| {
        format!(
            "Could not read \"{}\". It may be corrupted or an unsupported format.",
            file_name(path)
        )
    })?;

    let mut vstream: Option<&Value> = None;
    let mut astream: Option<&Value> = None;
    if let Some(arr) = v.get("streams").and_then(|s| s.as_array()) {
        for st in arr {
            let ctype = st.get("codec_type").and_then(|c| c.as_str()).unwrap_or("");
            let attached = st
                .pointer("/disposition/attached_pic")
                .and_then(|c| c.as_i64())
                .unwrap_or(0);
            if ctype == "video" && attached == 0 && vstream.is_none() {
                vstream = Some(st);
            }
            if ctype == "audio" && astream.is_none() {
                astream = Some(st);
            }
        }
    }

    let ext = ext_lower(path);
    let image_by_ext = IMAGE_EXTS.contains(&ext.as_str());
    let kind = if image_by_ext {
        "image"
    } else if vstream.is_some() {
        "video"
    } else if astream.is_some() {
        "audio"
    } else {
        return Err(format!(
            "\"{}\" has no audio or video stream that can be edited.",
            file_name(path)
        ));
    };

    let format = v.get("format");
    let mut width = 0u32;
    let mut height = 0u32;
    let mut fps = 0.0f64;
    let mut rotation = 0.0f64;
    let mut video_codec = String::new();
    if let Some(vs) = vstream {
        width = vs.get("width").and_then(|x| x.as_u64()).unwrap_or(0) as u32;
        height = vs.get("height").and_then(|x| x.as_u64()).unwrap_or(0) as u32;
        let avg = vs.get("avg_frame_rate").and_then(|x| x.as_str()).unwrap_or("0/0");
        let rfr = vs.get("r_frame_rate").and_then(|x| x.as_str()).unwrap_or("0/0");
        fps = parse_fps(avg);
        if fps <= 0.0 {
            fps = parse_fps(rfr);
        }
        if kind == "image" {
            fps = 0.0;
        }
        rotation = rotation_of(vs, vs.get("tags"));
        let norm = ((rotation % 360.0) + 360.0) % 360.0;
        if (norm - 90.0).abs() < 1.0 || (norm - 270.0).abs() < 1.0 {
            std::mem::swap(&mut width, &mut height);
        }
        video_codec = vs
            .get("codec_name")
            .and_then(|x| x.as_str())
            .unwrap_or("")
            .to_ascii_lowercase();
    }

    let mut audio_codec = String::new();
    let mut sample_rate = 0u32;
    let mut channels = 0u32;
    if let Some(asx) = astream {
        audio_codec = asx
            .get("codec_name")
            .and_then(|x| x.as_str())
            .unwrap_or("")
            .to_ascii_lowercase();
        sample_rate = asx.get("sample_rate").and_then(|x| x.as_str()).and_then(|s| s.parse().ok()).unwrap_or(0);
        channels = asx.get("channels").and_then(|x| x.as_u64()).unwrap_or(0) as u32;
    }

    let mut duration = if kind == "image" {
        5.0
    } else {
        json_f64(format.and_then(|f| f.get("duration")))
    };
    if kind != "image" && duration <= 0.0 {
        if let Some(vs) = vstream {
            let d = json_f64(vs.get("duration"));
            if d > duration {
                duration = d;
            }
        }
        if let Some(asx) = astream {
            let d = json_f64(asx.get("duration"));
            if d > duration {
                duration = d;
            }
        }
    }
    if kind != "image" && duration <= 0.0 {
        return Err(format!("Could not determine the duration of \"{}\".", file_name(path)));
    }

    let container = format
        .and_then(|f| f.get("format_name"))
        .and_then(|x| x.as_str())
        .unwrap_or("")
        .split(',')
        .next()
        .unwrap_or("")
        .to_string();
    let bitrate = json_f64(format.and_then(|f| f.get("bit_rate"))).max(0.0) as u64;
    let file_size = fs::metadata(p).map(|m| m.len()).unwrap_or(0);
    let has_audio = astream.is_some();
    let has_video = vstream.is_some();

    let web_playable = match kind {
        "image" => true,
        "video" => {
            let v_ok = matches!(video_codec.as_str(), "h264" | "vp8" | "vp9" | "av1");
            let c_ok = matches!(ext.as_str(), "mp4" | "m4v" | "mov" | "webm");
            let a_ok = if has_audio {
                matches!(audio_codec.as_str(), "aac" | "mp3" | "opus" | "vorbis")
            } else {
                true
            };
            v_ok && c_ok && a_ok
        }
        "audio" => {
            let e_ok = matches!(ext.as_str(), "mp3" | "wav" | "m4a" | "aac" | "ogg" | "oga" | "flac" | "opus");
            let c_ok = matches!(audio_codec.as_str(), "mp3" | "aac" | "flac" | "vorbis" | "opus")
                || audio_codec.starts_with("pcm_");
            e_ok && c_ok
        }
        _ => false,
    };

    Ok(MediaInfo {
        path: path.to_string(),
        name: file_name(path),
        kind: kind.to_string(),
        duration,
        width,
        height,
        fps,
        video_codec,
        audio_codec,
        container,
        has_audio,
        has_video,
        file_size,
        bitrate,
        sample_rate,
        channels,
        web_playable,
        rotation,
    })
}

pub fn generate_thumbnail(path: &str, time: f64) -> Result<String, String> {
    let paths = ffmpeg_paths()?;
    let dir = cache_dir().join("thumbs");
    ensure_dir(&dir)?;
    let t = if time.is_finite() { time.clamp(0.0, 86_400.0) } else { 0.0 };
    let key = hash_str(&format!(
        "thumb|{}|{}",
        file_fingerprint(path),
        (t * 100.0).round() as i64
    ));
    let out = dir.join(format!("{}.jpg", key));
    if out.is_file() {
        return Ok(out.to_string_lossy().to_string());
    }
    let tmp = dir.join(format!("{}.part.jpg", key));
    let build = |seek: f64| -> Vec<String> {
        let mut a: Vec<String> = vec!["-v".into(), "error".into(), "-nostdin".into(), "-y".into()];
        if seek > 0.0001 {
            a.push("-ss".into());
            a.push(format!("{:.3}", seek));
        }
        a.push("-i".into());
        a.push(path.to_string());
        a.push("-frames:v".into());
        a.push("1".into());
        a.push("-vf".into());
        a.push("scale=320:-2:flags=bicubic".into());
        a.push("-q:v".into());
        a.push("4".into());
        a.push("-an".into());
        a.push(tmp.to_string_lossy().to_string());
        a
    };
    let mut res = ffmpeg_ok(&paths, &build(t));
    if res.is_err() && t > 0.0 {
        res = ffmpeg_ok(&paths, &build(0.0));
    }
    if let Err(e) = res {
        let _ = fs::remove_file(&tmp);
        return Err(format!("Could not create thumbnail: {}", e));
    }
    fs::rename(&tmp, &out).map_err(|e| format!("Could not save thumbnail: {}", e))?;
    Ok(out.to_string_lossy().to_string())
}

/// Returns fine-grained peak values: one per 10 ms (40 samples @ 4 kHz), cached as JSON.
fn waveform_fine(path: &str) -> Result<Vec<f32>, String> {
    let paths = ffmpeg_paths()?;
    let dir = cache_dir().join("waveforms");
    ensure_dir(&dir)?;
    let key = hash_str(&format!("wave|{}", file_fingerprint(path)));
    let out = dir.join(format!("{}.json", key));
    if out.is_file() {
        if let Ok(txt) = fs::read_to_string(&out) {
            if let Ok(v) = serde_json::from_str::<Vec<f32>>(&txt) {
                return Ok(v);
            }
        }
    }
    let mut cmd = Command::new(&paths.ffmpeg);
    cmd.args([
        "-v", "error", "-nostdin", "-t", "14400", "-i", path, "-vn", "-ac", "1", "-ar", "4000", "-f",
        "f32le", "-",
    ])
    .stdin(Stdio::null())
    .stdout(Stdio::piped())
    .stderr(Stdio::piped());
    hide_console_window(&mut cmd);
    let mut child = cmd.spawn().map_err(|e| format!("Could not analyze audio: {}", e))?;
    let mut stdout = child.stdout.take().ok_or("Could not analyze audio.")?;
    let mut stderr = child.stderr.take().ok_or("Could not analyze audio.")?;
    let err_thread = std::thread::spawn(move || {
        let mut s = Vec::new();
        let _ = stderr.read_to_end(&mut s);
        s
    });
    let mut fine: Vec<f32> = Vec::new();
    let mut carry: Vec<u8> = Vec::new();
    let mut buf = vec![0u8; 256 * 1024];
    let mut peak: f32 = 0.0;
    let mut count: u32 = 0;
    loop {
        let n = match stdout.read(&mut buf) {
            Ok(0) => break,
            Ok(n) => n,
            Err(_) => break,
        };
        if carry.is_empty() {
            let full = n / 4 * 4;
            for c in buf[..full].chunks_exact(4) {
                let s = f32::from_le_bytes([c[0], c[1], c[2], c[3]]);
                if s.is_finite() {
                    let a = s.abs();
                    if a > peak {
                        peak = a;
                    }
                }
                count += 1;
                if count == 40 {
                    fine.push((peak.min(1.0) * 1000.0).round() / 1000.0);
                    peak = 0.0;
                    count = 0;
                }
            }
            carry.extend_from_slice(&buf[full..n]);
        } else {
            carry.extend_from_slice(&buf[..n]);
            let full = carry.len() / 4 * 4;
            for c in carry[..full].chunks_exact(4) {
                let s = f32::from_le_bytes([c[0], c[1], c[2], c[3]]);
                if s.is_finite() {
                    let a = s.abs();
                    if a > peak {
                        peak = a;
                    }
                }
                count += 1;
                if count == 40 {
                    fine.push((peak.min(1.0) * 1000.0).round() / 1000.0);
                    peak = 0.0;
                    count = 0;
                }
            }
            let rest = carry[full..].to_vec();
            carry = rest;
        }
    }
    if count > 0 {
        fine.push((peak.min(1.0) * 1000.0).round() / 1000.0);
    }
    let status = child.wait().map_err(|e| format!("Audio analysis failed: {}", e))?;
    let err = err_thread.join().unwrap_or_default();
    if !status.success() && fine.is_empty() {
        return Err(format!(
            "Could not analyze audio: {}",
            tail(&String::from_utf8_lossy(&err), 200)
        ));
    }
    let json = serde_json::to_string(&fine).map_err(|e| e.to_string())?;
    let _ = write_atomic(&out, json.as_bytes());
    Ok(fine)
}

pub fn generate_waveform(path: &str, buckets: Option<u32>) -> Result<Vec<f32>, String> {
    let fine = waveform_fine(path)?;
    let b = buckets.unwrap_or(800).clamp(64, 4000) as usize;
    if fine.is_empty() {
        return Ok(vec![0.0; b]);
    }
    let total = fine.len();
    let mut out = Vec::with_capacity(b);
    for i in 0..b {
        let lo = i * total / b;
        if lo >= total {
            out.push(0.0);
            continue;
        }
        let mut hi = (i + 1) * total / b;
        if hi <= lo {
            hi = lo + 1;
        }
        if hi > total {
            hi = total;
        }
        let mut m: f32 = 0.0;
        for &v in &fine[lo..hi] {
            if v > m {
                m = v;
            }
        }
        out.push((m.min(1.0) * 1000.0).round() / 1000.0);
    }
    Ok(out)
}

pub fn generate_proxy(path: &str) -> Result<String, String> {
    let info = probe(path)?;
    if info.kind == "image" {
        return Err("Images do not need an editing proxy.".into());
    }
    let paths = ffmpeg_paths()?;
    let dir = cache_dir().join("proxies");
    ensure_dir(&dir)?;
    let key = hash_str(&format!("proxy|{}", file_fingerprint(path)));
    if info.kind == "video" {
        let out = dir.join(format!("{}.mp4", key));
        if out.is_file() {
            return Ok(out.to_string_lossy().to_string());
        }
        let tmp = dir.join(format!("{}.part.mp4", key));
        let mut a: Vec<String> = vec![
            "-v".into(), "error".into(), "-nostdin".into(), "-y".into(), "-i".into(), path.to_string(),
            "-map".into(), "0:v:0".into(),
            "-vf".into(), "scale=1280:720:force_original_aspect_ratio=decrease:force_divisible_by=2".into(),
            "-c:v".into(), "libx264".into(), "-preset".into(), "veryfast".into(), "-crf".into(), "28".into(),
            "-pix_fmt".into(), "yuv420p".into(),
        ];
        if info.has_audio {
            for s in ["-map", "0:a:0", "-c:a", "aac", "-b:a", "128k", "-ac", "2", "-ar", "48000"] {
                a.push(s.into());
            }
        } else {
            a.push("-an".into());
        }
        a.push("-movflags".into());
        a.push("+faststart".into());
        a.push(tmp.to_string_lossy().to_string());
        ffmpeg_ok(&paths, &a).map_err(|e| {
            let _ = fs::remove_file(&tmp);
            format!("Could not create editing proxy: {}", e)
        })?;
        fs::rename(&tmp, &out).map_err(|e| format!("Could not save proxy: {}", e))?;
        Ok(out.to_string_lossy().to_string())
    } else {
        if !info.has_audio {
            return Err("This file has no audio stream.".into());
        }
        let out = dir.join(format!("{}.m4a", key));
        if out.is_file() {
            return Ok(out.to_string_lossy().to_string());
        }
        let tmp = dir.join(format!("{}.part.m4a", key));
        let a: Vec<String> = vec![
            "-v".into(), "error".into(), "-nostdin".into(), "-y".into(), "-i".into(), path.to_string(),
            "-vn".into(), "-c:a".into(), "aac".into(), "-b:a".into(), "160k".into(), "-ac".into(), "2".into(),
            "-ar".into(), "48000".into(), tmp.to_string_lossy().to_string(),
        ];
        ffmpeg_ok(&paths, &a).map_err(|e| {
            let _ = fs::remove_file(&tmp);
            format!("Could not create editing proxy: {}", e)
        })?;
        fs::rename(&tmp, &out).map_err(|e| format!("Could not save proxy: {}", e))?;
        Ok(out.to_string_lossy().to_string())
    }
}

pub fn save_generated_png(base64_data: &str, category: &str, _content_hint: &str) -> Result<String, String> {
    let data = match base64_data.split_once(',') {
        Some((_, d)) => d,
        None => base64_data,
    };
    let bytes = STANDARD
        .decode(data.trim())
        .map_err(|_| "Could not decode generated image data.".to_string())?;
    if bytes.len() > 40 * 1024 * 1024 {
        return Err("Generated image is too large to save.".into());
    }
    let cat: String = category
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
        .collect::<String>()
        .to_ascii_lowercase();
    let cat = if cat.is_empty() { "misc".to_string() } else { cat };
    let dir = generated_dir().join(&cat);
    ensure_dir(&dir)?;
    let key = hash_bytes(&bytes);
    let out = dir.join(format!("{}.png", key));
    if out.is_file() {
        return Ok(out.to_string_lossy().to_string());
    }
    write_atomic(&out, &bytes)?;
    Ok(out.to_string_lossy().to_string())
}

pub fn extract_frame(path: &str, time: f64) -> Result<String, String> {
    let paths = ffmpeg_paths()?;
    let dir = generated_dir().join("frames");
    ensure_dir(&dir)?;
    let t = if time.is_finite() { time.max(0.0) } else { 0.0 };
    let key = hash_str(&format!(
        "frame|{}|{}",
        file_fingerprint(path),
        (t * 1000.0).round() as i64
    ));
    let out = dir.join(format!("{}.png", key));
    if out.is_file() {
        return Ok(out.to_string_lossy().to_string());
    }
    let tmp = dir.join(format!("{}.part.png", key));
    let a: Vec<String> = vec![
        "-v".into(), "error".into(), "-nostdin".into(), "-y".into(),
        "-ss".into(), format!("{:.3}", t), "-i".into(), path.to_string(),
        "-frames:v".into(), "1".into(), "-an".into(), tmp.to_string_lossy().to_string(),
    ];
    if let Err(e) = ffmpeg_ok(&paths, &a) {
        let _ = fs::remove_file(&tmp);
        return Err(format!("Could not extract a frame here: {}", e));
    }
    fs::rename(&tmp, &out).map_err(|e| format!("Could not save frame: {}", e))?;
    Ok(out.to_string_lossy().to_string())
}

pub fn extract_audio(path: &str, in_point: f64, duration: f64, out_path: &str) -> Result<String, String> {
    let paths = ffmpeg_paths()?;
    let out_p = Path::new(out_path);
    if let Some(parent) = out_p.parent() {
        ensure_dir(parent)?;
    }
    let a: Vec<String> = vec![
        "-v".into(), "error".into(), "-nostdin".into(), "-y".into(),
        "-ss".into(), format!("{:.3}", in_point.max(0.0)),
        "-t".into(), format!("{:.3}", duration.max(0.05)),
        "-i".into(), path.to_string(),
        "-vn".into(), "-c:a".into(), "libmp3lame".into(), "-q:a".into(), "2".into(),
        out_path.to_string(),
    ];
    ffmpeg_ok(&paths, &a).map_err(|e| format!("Could not extract audio: {}", e))?;
    Ok(out_path.to_string())
}

pub fn reverse_clip(path: &str, in_point: f64, duration: f64) -> Result<String, String> {
    let info = probe(path)?;
    if info.kind == "image" {
        return Err("Images can't be reversed.".into());
    }
    if !info.has_audio && !info.has_video {
        return Err("Nothing to reverse in this file.".into());
    }
    let in_p = if in_point.is_finite() { in_point.max(0.0) } else { 0.0 };
    let dur = if duration.is_finite() { duration.clamp(0.05, 180.0) } else { 0.0 };
    if dur <= 0.0 {
        return Err("Clip is too short to reverse.".into());
    }
    let paths = ffmpeg_paths()?;
    let dir = generated_dir().join("reversed");
    ensure_dir(&dir)?;
    let key = hash_str(&format!(
        "rev|{}|{:.3}|{:.3}",
        file_fingerprint(path),
        in_p,
        dur
    ));

    if info.kind == "audio" || !info.has_video {
        let out = dir.join(format!("{}.m4a", key));
        if out.is_file() {
            return Ok(out.to_string_lossy().to_string());
        }
        let tmp = dir.join(format!("{}.part.m4a", key));
        let a: Vec<String> = vec![
            "-v".into(), "error".into(), "-nostdin".into(), "-y".into(),
            "-ss".into(), format!("{:.3}", in_p), "-t".into(), format!("{:.3}", dur),
            "-i".into(), path.to_string(),
            "-vn".into(), "-af".into(), "areverse".into(),
            "-c:a".into(), "aac".into(), "-b:a".into(), "192k".into(),
            tmp.to_string_lossy().to_string(),
        ];
        ffmpeg_ok(&paths, &a).map_err(|e| {
            let _ = fs::remove_file(&tmp);
            format!("Could not reverse audio: {}", e)
        })?;
        fs::rename(&tmp, &out).map_err(|e| format!("Could not save reversed audio: {}", e))?;
        return Ok(out.to_string_lossy().to_string());
    }

    let fps = if info.fps.is_finite() && info.fps >= 1.0 && info.fps <= 120.0 {
        info.fps
    } else {
        30.0
    };
    let out = dir.join(format!("{}.mp4", key));
    if out.is_file() {
        return Ok(out.to_string_lossy().to_string());
    }
    let work = temp_dir().join(format!("rev-{}", key));
    let _ = fs::remove_dir_all(&work);
    ensure_dir(&work)?;

    let total_frames = (dur * fps).round().max(1.0) as u64;
    let seg_frames = ((fps * 2.0).round() as u64).clamp(12, 120);
    let n_segs = (total_frames + seg_frames - 1) / seg_frames;
    let g_str = seg_frames.to_string();

    let mut seg_paths: Vec<PathBuf> = Vec::with_capacity(n_segs as usize);
    for k in 0..n_segs {
        let f0 = k * seg_frames;
        let f1 = ((k + 1) * seg_frames).min(total_frames);
        let n = f1 - f0;
        let start = f0 as f64 / fps;
        let window = n as f64 / fps;
        let seg = work.join(format!("seg_{:05}.mov", k));
        let graph = if info.has_audio {
            format!(
                "[0:v:0]fps={fps:.6},reverse,trim=end_frame={n},setpts=PTS-STARTPTS,format=yuv420p[v];[0:a:0]areverse,apad=whole_dur={window:.6},atrim=duration={window:.6},asetpts=PTS-STARTPTS,aresample=48000[a]"
            )
        } else {
            format!(
                "[0:v:0]fps={fps:.6},reverse,trim=end_frame={n},setpts=PTS-STARTPTS,format=yuv420p[v]"
            )
        };
        let mut a: Vec<String> = vec![
            "-v".into(), "error".into(), "-nostdin".into(), "-y".into(),
            "-ss".into(), format!("{:.6}", in_p + start),
            "-t".into(), format!("{:.6}", window),
            "-i".into(), path.to_string(),
            "-filter_complex".into(), graph,
            "-map".into(), "[v]".into(),
        ];
        if info.has_audio {
            for s in ["-map", "[a]", "-c:a", "pcm_s16le", "-ar", "48000", "-ac", "2"] {
                a.push(s.into());
            }
        } else {
            a.push("-an".into());
        }
        for s in [
            "-c:v", "libx264", "-preset", "ultrafast", "-crf", "18", "-pix_fmt", "yuv420p",
            "-g", &g_str, "-movflags", "+faststart",
        ] {
            a.push(s.into());
        }
        a.push(seg.to_string_lossy().to_string());
        if let Err(e) = ffmpeg_ok(&paths, &a) {
            let _ = fs::remove_dir_all(&work);
            return Err(format!("Could not reverse this clip: {}", e));
        }
        seg_paths.push(seg);
    }

    let mut list_txt = String::new();
    for seg in seg_paths.iter().rev() {
        let s = seg.to_string_lossy().replace('\\', "/");
        list_txt.push_str(&format!("file '{}'\n", s));
    }
    let list = work.join("list.txt");
    if let Err(e) = fs::write(&list, list_txt) {
        let _ = fs::remove_dir_all(&work);
        return Err(format!("Could not prepare reversal: {}", e));
    }
    let tmp_out = dir.join(format!("{}.part.mp4", key));
    let mut a: Vec<String> = vec![
        "-v".into(), "error".into(), "-nostdin".into(), "-y".into(),
        "-f".into(), "concat".into(), "-safe".into(), "0".into(),
        "-i".into(), list.to_string_lossy().to_string(),
        "-c:v".into(), "libx264".into(), "-preset".into(), "veryfast".into(),
        "-crf".into(), "20".into(), "-pix_fmt".into(), "yuv420p".into(),
    ];
    if info.has_audio {
        for s in ["-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2"] {
            a.push(s.into());
        }
    } else {
        a.push("-an".into());
    }
    a.push("-movflags".into());
    a.push("+faststart".into());
    a.push(tmp_out.to_string_lossy().to_string());
    let res = ffmpeg_ok(&paths, &a);
    let _ = fs::remove_dir_all(&work);
    if let Err(e) = res {
        let _ = fs::remove_file(&tmp_out);
        return Err(format!("Could not reverse this clip: {}", e));
    }
    fs::rename(&tmp_out, &out).map_err(|e| format!("Could not save reversed clip: {}", e))?;
    Ok(out.to_string_lossy().to_string())
}

fn process_audio_filter(path: &str, mode: &str, filter: &str) -> Result<String, String> {
    if !Path::new(path).exists() {
        return Err("Source file not found".into());
    }
    let paths = ffmpeg_paths()?;
    let info = probe(path)?;
    if !info.has_audio {
        return Err("This clip has no audio stream".into());
    }
    let key = hash_str(&format!("{}:{}", mode, file_fingerprint(path)));
    let dir = generated_dir().join("audio");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let out = dir.join(format!("{}_{}.m4a", mode, key));
    if out.exists() && fs::metadata(&out).map(|m| m.len() > 0).unwrap_or(false) {
        return Ok(out.to_string_lossy().to_string());
    }
    let tmp_out = dir.join(format!("{}_{}.part.m4a", mode, key));
    let args: Vec<String> = vec![
        "-v".into(), "error".into(), "-nostdin".into(), "-y".into(),
        "-i".into(), path.to_string(),
        "-vn".into(),
        "-af".into(), filter.to_string(),
        "-c:a".into(), "aac".into(),
        "-b:a".into(), "192k".into(),
        "-ar".into(), "48000".into(),
        "-ac".into(), "2".into(),
        "-movflags".into(), "+faststart".into(),
        tmp_out.to_string_lossy().to_string(),
    ];
    if let Err(e) = ffmpeg_ok(&paths, &args) {
        let _ = fs::remove_file(&tmp_out);
        return Err(format!("Audio processing failed: {}", e));
    }
    fs::rename(&tmp_out, &out).map_err(|e| format!("Could not save processed audio: {}", e))?;
    Ok(out.to_string_lossy().to_string())
}

pub fn enhance_audio(path: &str) -> Result<String, String> {
    process_audio_filter(
        path,
        "enhanced",
        "highpass=f=80,afftdn=nf=-22,acompressor=threshold=-18dB:ratio=3:attack=10:release=120,loudnorm=I=-16:TP=-1.5:LRA=11",
    )
}

pub fn normalize_audio(path: &str) -> Result<String, String> {
    process_audio_filter(
        path,
        "normalized",
        "loudnorm=I=-14:TP=-1.5:LRA=11",
    )
}

pub fn save_recorded_media(name: &str, bytes: &[u8]) -> Result<String, String> {
    if bytes.is_empty() {
        return Err("Recording is empty".into());
    }
    let dir = generated_dir().join("recordings");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let clean: String = name
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.' { c } else { '_' })
        .collect();
    let file_name = if clean.trim().is_empty() {
        "recording.webm".to_string()
    } else {
        clean
    };
    let out = dir.join(file_name);
    fs::write(&out, bytes).map_err(|e| format!("Could not save recording: {}", e))?;
    Ok(out.to_string_lossy().to_string())
}
