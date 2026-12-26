use crate::media::tail;
use crate::paths::*;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::io::{BufRead, BufReader, Read};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::thread;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

fn d_bg() -> String {
    "#000000".into()
}

#[derive(Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase", default)]
pub struct ProjectSettingsDto {
    pub width: u32,
    pub height: u32,
    pub fps: f64,
    pub background: String,
}
impl Default for ProjectSettingsDto {
    fn default() -> Self {
        Self { width: 1280, height: 720, fps: 30.0, background: d_bg() }
    }
}

#[derive(Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct TrackDto {
    pub id: String,
    pub kind: String,
    pub name: String,
    pub locked: bool,
    pub muted: bool,
    pub hidden: bool,
    pub volume: Option<f64>,
    pub height: Option<f64>,
}

#[derive(Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase", default)]
pub struct TransformDto {
    pub x: f64,
    pub y: f64,
    pub scale: f64,
    pub rotation: f64,
}
impl Default for TransformDto {
    fn default() -> Self {
        Self { x: 0.0, y: 0.0, scale: 1.0, rotation: 0.0 }
    }
}

#[derive(Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct CropDto {
    pub top: f64,
    pub right: f64,
    pub bottom: f64,
    pub left: f64,
}

#[derive(Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ColorDto {
    pub brightness: f64,
    pub contrast: f64,
    pub saturation: f64,
    pub temperature: f64,
    pub tint: f64,
    pub highlights: f64,
    pub shadows: f64,
    pub exposure: f64,
    pub gamma: f64,
    pub vibrance: f64,
    pub hue: f64,
}

#[derive(Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase", default)]
pub struct EffectDto {
    #[serde(rename = "type")]
    pub kind: String,
    pub intensity: f64,
    pub enabled: bool,
}
impl Default for EffectDto {
    fn default() -> Self {
        Self { kind: String::new(), intensity: 50.0, enabled: true }
    }
}

#[derive(Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase", default)]
pub struct TransitionDto {
    #[serde(rename = "type")]
    pub kind: String,
    pub duration: f64,
}
impl Default for TransitionDto {
    fn default() -> Self {
        Self { kind: String::new(), duration: 0.5 }
    }
}

#[derive(Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase", default)]
pub struct ClipDto {
    pub id: String,
    pub track_id: String,
    pub kind: String,
    pub media_id: Option<String>,
    pub name: String,
    pub start: f64,
    pub duration: f64,
    pub in_point: f64,
    pub speed: f64,
    pub opacity: f64,
    pub volume: f64,
    pub fade_in: f64,
    pub fade_out: f64,
    pub audio_fade_in: f64,
    pub audio_fade_out: f64,
    pub muted: bool,
    pub transform: TransformDto,
    pub crop: CropDto,
    pub color: ColorDto,
    pub effects: Vec<EffectDto>,
    pub transition_in: Option<TransitionDto>,
    pub transition_out: Option<TransitionDto>,
    pub text_overlay_path: Option<String>,
}
impl Default for ClipDto {
    fn default() -> Self {
        Self {
            id: String::new(),
            track_id: String::new(),
            kind: String::new(),
            media_id: None,
            name: String::new(),
            start: 0.0,
            duration: 0.0,
            in_point: 0.0,
            speed: 1.0,
            opacity: 1.0,
            volume: 1.0,
            fade_in: 0.0,
            fade_out: 0.0,
            audio_fade_in: 0.0,
            audio_fade_out: 0.0,
            muted: false,
            transform: TransformDto::default(),
            crop: CropDto::default(),
            color: ColorDto::default(),
            effects: Vec::new(),
            transition_in: None,
            transition_out: None,
            text_overlay_path: None,
        }
    }
}

#[derive(Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase", default)]
pub struct MediaDto {
    pub id: String,
    pub path: String,
    pub kind: String,
    pub name: String,
    pub width: u32,
    pub height: u32,
    pub duration: f64,
    pub has_audio: bool,
    pub has_video: bool,
}
impl Default for MediaDto {
    fn default() -> Self {
        Self {
            id: String::new(),
            path: String::new(),
            kind: "video".into(),
            name: String::new(),
            width: 0,
            height: 0,
            duration: 0.0,
            has_audio: false,
            has_video: false,
        }
    }
}

#[derive(Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ProjectDto {
    pub settings: ProjectSettingsDto,
    pub tracks: Vec<TrackDto>,
    pub clips: Vec<ClipDto>,
    pub media: Vec<MediaDto>,
}

#[derive(Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ExportRequest {
    pub job_id: String,
    pub output_path: String,
    pub format: String,
    pub codec: String,
    #[serde(default)]
    pub quality: Option<String>,
    #[serde(default)]
    pub crf: Option<f64>,
    #[serde(default)]
    pub bitrate_kbps: Option<f64>,
    #[serde(default)]
    pub preset: Option<String>,
    #[serde(default)]
    pub hardware: Option<String>,
    #[serde(default)]
    pub audio_codec: Option<String>,
    #[serde(default)]
    pub audio_bitrate_kbps: Option<f64>,
    #[serde(default)]
    pub project: ProjectDto,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ExportOutcome {
    pub job_id: String,
    pub output_path: String,
    pub cancelled: bool,
    pub encoder: String,
    pub elapsed_ms: u64,
    pub file_size: u64,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ExportProgress {
    pub job_id: String,
    pub percent: f64,
    pub time_sec: f64,
    pub total_sec: f64,
    pub fps: f64,
    pub speed: f64,
    pub eta_sec: Option<f64>,
    pub encoder: String,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ExportDone {
    pub job_id: String,
    pub success: bool,
    pub cancelled: bool,
    pub output_path: String,
    pub error: Option<String>,
    pub encoder: String,
    pub elapsed_ms: u64,
    pub file_size: u64,
}

fn sanitize_token(s: &str) -> String {
    let t: String = s
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .take(48)
        .collect();
    if t.is_empty() {
        "job".into()
    } else {
        t
    }
}

fn sanitize_speed(v: f64) -> f64 {
    if v.is_finite() {
        v.clamp(0.05, 20.0)
    } else {
        1.0
    }
}

fn clamp_frac(v: f64) -> f64 {
    if v.is_finite() {
        v.clamp(0.0, 0.45)
    } else {
        0.0
    }
}

fn png_dims(path: &str) -> Option<(i64, i64)> {
    let bytes = fs::read(path).ok()?;
    if bytes.len() < 24 || &bytes[0..8] != b"\x89PNG\r\n\x1a\n" {
        return None;
    }
    let w = u32::from_be_bytes([bytes[16], bytes[17], bytes[18], bytes[19]]) as i64;
    let h = u32::from_be_bytes([bytes[20], bytes[21], bytes[22], bytes[23]]) as i64;
    if w > 0 && h > 0 {
        Some((w, h))
    } else {
        None
    }
}

fn clip_fade(v: f64, dur: f64) -> f64 {
    if v.is_finite() {
        v.clamp(0.0, dur)
    } else {
        0.0
    }
}

fn sanitize_color(input: &str) -> String {
    let s: String = input.chars().filter(|c| c.is_ascii_hexdigit()).collect();
    match s.len() {
        6 => s.to_ascii_uppercase(),
        8 => s[0..6].to_ascii_uppercase(),
        3 => s
            .chars()
            .flat_map(|c| [c, c])
            .collect::<String>()
            .to_ascii_uppercase(),
        _ => "000000".into(),
    }
}

fn is_alpha_transition(kind: &str) -> bool {
    matches!(
        kind,
        "fade" | "crossDissolve" | "wipeLeft" | "wipeRight" | "zoom" | "blur" | "dipBlack"
    )
}

/// A filter chain being assembled. Keeps pending filters for the current stream and
/// allows flushing to a label so complex effects (glow) can split/blend and continue.
struct FChain {
    parts: Vec<String>,
    in_label: String,
    filters: Vec<String>,
    tmp: u32,
    prefix: String,
}

impl FChain {
    fn new(prefix: &str, in_label: String) -> Self {
        Self {
            parts: Vec::new(),
            in_label,
            filters: Vec::new(),
            tmp: 0,
            prefix: prefix.to_string(),
        }
    }
    fn add(&mut self, f: impl Into<String>) {
        self.filters.push(f.into());
    }
    fn tmp_label(&mut self) -> String {
        self.tmp += 1;
        format!("{}_t{}", self.prefix, self.tmp)
    }
    fn flush(&mut self, out_label: &str) {
        if self.filters.is_empty() {
            self.filters.push("null".into());
        }
        self.parts
            .push(format!("[{}]{}[{}]", self.in_label, self.filters.join(","), out_label));
        self.in_label = out_label.to_string();
        self.filters.clear();
    }
}

fn add_color_filters(ch: &mut FChain, col: &ColorDto) {
    let b = if col.brightness.is_finite() { col.brightness.clamp(-100.0, 100.0) / 100.0 } else { 0.0 };
    let con = if col.contrast.is_finite() { col.contrast.clamp(-100.0, 100.0) / 100.0 } else { 0.0 };
    let sat = if col.saturation.is_finite() { col.saturation.clamp(-100.0, 100.0) / 100.0 } else { 0.0 };
    let gam = if col.gamma.is_finite() { col.gamma.clamp(-100.0, 100.0) / 100.0 } else { 0.0 };
    if b.abs() > 0.001 || con.abs() > 0.001 || sat.abs() > 0.001 || gam.abs() > 0.001 {
        ch.add(format!(
            "eq=brightness={:.4}:contrast={:.4}:saturation={:.4}:gamma={:.4}",
            b * 0.5,
            (1.0 + con * 0.8).clamp(0.05, 3.0),
            (1.0 + sat * 0.9).clamp(0.0, 3.0),
            (1.0 + gam * 0.5).clamp(0.15, 3.0)
        ));
    }
    let hue = if col.hue.is_finite() { col.hue.clamp(-180.0, 180.0) } else { 0.0 };
    if hue.abs() > 0.01 {
        ch.add(format!("hue=h={:.3}", hue));
    }
    let temp = if col.temperature.is_finite() { col.temperature.clamp(-100.0, 100.0) } else { 0.0 };
    if temp.abs() > 0.01 {
        let k = (6500.0 + temp * 35.0).clamp(2000.0, 12000.0);
        ch.add(format!("colortemperature=temperature={:.0}", k));
    }
    let tint = if col.tint.is_finite() { col.tint.clamp(-100.0, 100.0) / 100.0 } else { 0.0 };
    if tint.abs() > 0.001 {
        ch.add(format!("colorbalance=gm={:.3}", tint * 0.4));
    }
    let vib = if col.vibrance.is_finite() { col.vibrance.clamp(-100.0, 100.0) / 100.0 } else { 0.0 };
    if vib.abs() > 0.001 {
        ch.add(format!("vibrance=intensity={:.3}", vib * 0.8));
    }
    let exp = if col.exposure.is_finite() { col.exposure.clamp(-100.0, 100.0) / 100.0 } else { 0.0 };
    if exp.abs() > 0.001 {
        ch.add(format!("exposure=exposure={:.3}", exp * 1.2));
    }
    let sh = if col.shadows.is_finite() { col.shadows.clamp(-100.0, 100.0) / 100.0 } else { 0.0 };
    let hl = if col.highlights.is_finite() { col.highlights.clamp(-100.0, 100.0) / 100.0 } else { 0.0 };
    if sh.abs() > 0.001 || hl.abs() > 0.001 {
        let mut pts = String::from("0/0");
        if sh.abs() > 0.001 {
            pts.push_str(&format!(" 0.25/{:.4}", (0.25 + sh * 0.18).clamp(0.02, 0.48)));
        }
        pts.push_str(" 0.5/0.5");
        if hl.abs() > 0.001 {
            pts.push_str(&format!(" 0.75/{:.4}", (0.75 + hl * 0.18).clamp(0.52, 0.98)));
        }
        pts.push_str(" 1/1");
        ch.add(format!("curves=all='{}'", pts));
    }
}

fn add_effect_filter(ch: &mut FChain, kind: &str, intensity: f64) {
    let t = if intensity.is_finite() { intensity.clamp(-100.0, 100.0) } else { 50.0 };
    match kind {
        "blur" => {
            let s = t.clamp(0.0, 100.0) / 100.0 * 20.0;
            if s > 0.05 {
                ch.add(format!("gblur=sigma={:.2}", s));
            }
        }
        "sharpen" => {
            let a = t.clamp(0.0, 100.0) / 100.0 * 2.0;
            if a > 0.01 {
                ch.add(format!("unsharp=5:5:{:.3}:5:5:0.0", a));
            }
        }
        "vignette" => {
            let a = t.clamp(0.0, 100.0) / 100.0 * std::f64::consts::FRAC_PI_2;
            if a > 0.02 {
                ch.add(format!("vignette=angle={:.4}", a));
            }
        }
        "grain" => {
            let n = t.clamp(0.0, 100.0) / 100.0 * 40.0;
            if n > 0.5 {
                ch.add(format!("noise=alls={:.1}:allf=t", n));
            }
        }
        "bw" => {
            let s = 1.0 - t.clamp(0.0, 100.0) / 100.0;
            ch.add(format!("hue=s={:.3}", s));
        }
        "sepia" => {
            let a = t.clamp(0.0, 100.0) / 100.0;
            if a > 0.005 {
                ch.add(format!(
                    "colorchannelmixer=rr={:.4}:rg={:.4}:rb={:.4}:gr={:.4}:gg={:.4}:gb={:.4}:br={:.4}:bg={:.4}:bb={:.4}",
                    1.0 - 0.607 * a,
                    0.769 * a,
                    0.189 * a,
                    0.349 * a,
                    1.0 - 0.314 * a,
                    0.168 * a,
                    0.272 * a,
                    0.534 * a,
                    1.0 - 0.869 * a
                ));
            }
        }
        "saturation" => {
            let a = (t - 50.0) / 50.0;
            if a.abs() > 0.005 {
                ch.add(format!("eq=saturation={:.4}", (1.0 + a * 0.8).clamp(0.0, 3.0)));
            }
        }
        "contrast" => {
            let a = (t - 50.0) / 50.0;
            if a.abs() > 0.005 {
                ch.add(format!("eq=contrast={:.4}", (1.0 + a * 0.8).clamp(0.05, 3.0)));
            }
        }
        "brightness" => {
            let a = (t - 50.0) / 50.0;
            if a.abs() > 0.005 {
                ch.add(format!("eq=brightness={:.4}", a * 0.5));
            }
        }
        "hue" => {
            let a = (t - 50.0) / 50.0 * 90.0;
            if a.abs() > 0.05 {
                ch.add(format!("hue=h={:.3}", a));
            }
        }
        "exposure" => {
            let a = (t - 50.0) / 50.0 * 1.2;
            if a.abs() > 0.005 {
                ch.add(format!("exposure=exposure={:.3}", a));
            }
        }
        _ => {}
    }
}

fn build_video_chain(
    chain: &mut FChain,
    clip: &ClipDto,
    media: Option<&MediaDto>,
    kind: &str,
    out_w: i32,
    out_h: i32,
    fps: f64,
) -> Result<(), String> {
    let scale = if clip.transform.scale.is_finite() {
        clip.transform.scale.clamp(0.02, 8.0)
    } else {
        1.0
    };
    match kind {
        "video" => {
            let m = media.ok_or_else(|| format!("Clip \"{}\" has no media file linked.", clip.name))?;
            let speed = sanitize_speed(clip.speed);
            if (speed - 1.0).abs() > 0.0005 {
                chain.add(format!("setpts=(PTS-STARTPTS)/{:.6}", speed));
            } else {
                chain.add("setpts=PTS-STARTPTS");
            }
            chain.add(format!("fps={:.6}", fps));
            let iw = m.width.max(2) as i64;
            let ih = m.height.max(2) as i64;
            let l = clamp_frac(clip.crop.left);
            let r = clamp_frac(clip.crop.right);
            let t = clamp_frac(clip.crop.top);
            let b = clamp_frac(clip.crop.bottom);
            let cw = ((((iw as f64) * (1.0 - l - r).max(0.05)).round() as i64).max(2)) & !1;
            let ch = ((((ih as f64) * (1.0 - t - b).max(0.05)).round() as i64).max(2)) & !1;
            let cx = (((iw as f64) * l).round() as i64).clamp(0, (iw - cw).max(0));
            let cy = (((ih as f64) * t).round() as i64).clamp(0, (ih - ch).max(0));
            if l + r + t + b > 0.0005 {
                chain.add(format!("crop={}:{}:{}:{}", cw, ch, cx, cy));
            }
            let k = (out_w as f64 / cw as f64).min(out_h as f64 / ch as f64) * scale;
            let mut ow = (((cw as f64) * k).round() as i64).max(2);
            ow -= ow & 1;
            let mut oh = (((ch as f64) * k).round() as i64).max(2);
            oh -= oh & 1;
            chain.add(format!("scale={}:{}:flags=bicubic", ow, oh));
            chain.add("setsar=1");
            chain.add("format=rgba");
        }
        "image" => {
            let m = media.ok_or_else(|| format!("Image clip \"{}\" has no media file linked.", clip.name))?;
            chain.add("setpts=PTS-STARTPTS");
            chain.add(format!("fps={:.6}", fps));
            let iw = m.width.max(2) as f64;
            let ih = m.height.max(2) as f64;
            let k = (out_w as f64 / iw).min(out_h as f64 / ih) * scale;
            let mut ow = ((iw * k).round() as i64).max(2);
            ow -= ow & 1;
            let mut oh = ((ih * k).round() as i64).max(2);
            oh -= oh & 1;
            chain.add(format!("scale={}:{}:flags=bicubic", ow, oh));
            chain.add("setsar=1");
            chain.add("format=rgba");
        }
        "text" => {
            chain.add("setpts=PTS-STARTPTS");
            chain.add(format!("fps={:.6}", fps));
            let mut ow = (((out_w as f64) * scale).round() as i64).max(2);
            ow -= ow & 1;
            let mut oh = (((out_h as f64) * scale).round() as i64).max(2);
            oh -= oh & 1;
            let src_dims = clip.text_overlay_path.as_deref().and_then(png_dims);
            let needs_scale = match src_dims {
                Some((sw, sh)) => sw != ow || sh != oh,
                None => true,
            };
            if needs_scale {
                chain.add(format!("scale={}:{}:flags=bicubic", ow, oh));
            }
            chain.add("setsar=1");
            chain.add("format=rgba");
        }
        _ => return Err(format!("Clip \"{}\" has an unsupported type.", clip.name)),
    }

    add_color_filters(chain, &clip.color);

    for eff in &clip.effects {
        if !eff.enabled {
            continue;
        }
        if eff.kind == "glow" {
            let intensity = if eff.intensity.is_finite() {
                eff.intensity.clamp(0.0, 100.0) / 100.0
            } else {
                0.5
            };
            if intensity <= 0.005 {
                continue;
            }
            let pre = chain.tmp_label();
            chain.flush(&pre);
            let a = chain.tmp_label();
            let b = chain.tmp_label();
            let b2 = chain.tmp_label();
            let post = chain.tmp_label();
            chain.parts.push(format!("[{}]split[{}][{}]", pre, a, b));
            chain.parts.push(format!(
                "[{}]gblur=sigma={:.2}:steps=2[{}]",
                b,
                2.0 + intensity * 16.0,
                b2
            ));
            chain.parts.push(format!(
                "[{}][{}]blend=all_mode=screen:all_opacity={:.3}[{}]",
                a,
                b2,
                0.15 + intensity * 0.65,
                post
            ));
            chain.in_label = post;
        } else {
            add_effect_filter(chain, &eff.kind, eff.intensity);
        }
    }

    chain.add("format=rgba");

    let rot = if clip.transform.rotation.is_finite() { clip.transform.rotation } else { 0.0 };
    let mut rd = rot % 360.0;
    if rd > 180.0 {
        rd -= 360.0;
    }
    if rd < -180.0 {
        rd += 360.0;
    }
    if rd.abs() > 0.01 {
        let r = rd.to_radians();
        chain.add(format!(
            "rotate={:.6}:ow='rotw({:.6})':oh='roth({:.6})':fillcolor=none",
            r, r, r
        ));
    }
    Ok(())
}

fn build_overlay_pos(clip: &ClipDto, start: f64, end: f64, dur: f64) -> (String, String) {
    let tx = if clip.transform.x.is_finite() {
        clip.transform.x.clamp(-100000.0, 100000.0)
    } else {
        0.0
    };
    let ty = if clip.transform.y.is_finite() {
        clip.transform.y.clamp(-100000.0, 100000.0)
    } else {
        0.0
    };
    let mut dx: Vec<String> = Vec::new();
    let mut dy: Vec<String> = Vec::new();
    if let Some(tin) = &clip.transition_in {
        let d = clip_fade(tin.duration, dur);
        if d > 0.01 {
            let p = format!("clip((t-{:.5})/{:.5},0,1)", start, d);
            match tin.kind.as_str() {
                "slideLeft" => dx.push(format!("(-W*(1-{}))", p)),
                "slideRight" => dx.push(format!("(W*(1-{}))", p)),
                "slideUp" => dy.push(format!("(H*(1-{}))", p)),
                "slideDown" => dy.push(format!("(-H*(1-{}))", p)),
                "push" => dx.push(format!("(W*(1-{}))", p)),
                _ => {}
            }
        }
    }
    if let Some(tout) = &clip.transition_out {
        let d = clip_fade(tout.duration, dur);
        if d > 0.01 {
            let s = end - d;
            let p = format!("clip((t-{:.5})/{:.5},0,1)", s, d);
            match tout.kind.as_str() {
                "slideLeft" => dx.push(format!("(-W*{})", p)),
                "slideRight" => dx.push(format!("(W*{})", p)),
                "slideUp" => dx.push(format!("(-H*{})", p)),
                "slideDown" => dx.push(format!("(H*{})", p)),
                "push" => dx.push(format!("(-W*{})", p)),
                _ => {}
            }
        }
    }
    let mut x = format!("(W-w)/2+({:.3})", tx);
    for e in &dx {
        x.push('+');
        x.push_str(e);
    }
    let mut y = format!("(H-h)/2+({:.3})", ty);
    for e in &dy {
        y.push('+');
        y.push_str(e);
    }
    (x, y)
}

struct BuiltPlan {
    total_dur: f64,
    inputs: Vec<Vec<String>>,
    filter: String,
    audio_out: bool,
}

fn build_plan(req: &ExportRequest) -> Result<BuiltPlan, String> {
    let project = &req.project;
    let s = &project.settings;
    let mut out_w = s.width.max(16) as i32;
    out_w -= out_w & 1;
    let mut out_h = s.height.max(16) as i32;
    out_h -= out_h & 1;
    let fps = if s.fps.is_finite() && s.fps >= 1.0 && s.fps <= 240.0 {
        s.fps
    } else {
        30.0
    };
    let bg = sanitize_color(&s.background);

    let mut total = 0.0f64;
    for c in &project.clips {
        if c.start.is_finite() && c.duration.is_finite() && c.duration > 0.0 {
            let e = c.start.max(0.0) + c.duration;
            if e > total {
                total = e;
            }
        }
    }
    if project.clips.is_empty() || total <= 0.05 {
        return Err("The timeline is empty — add at least one clip before exporting.".into());
    }
    total = (total * 1000.0).ceil() / 1000.0;

    let tracks: HashMap<&str, &TrackDto> =
        project.tracks.iter().map(|t| (t.id.as_str(), t)).collect();
    let media: HashMap<&str, &MediaDto> =
        project.media.iter().map(|m| (m.id.as_str(), m)).collect();
    for c in &project.clips {
        if !tracks.contains_key(c.track_id.as_str()) {
            return Err(format!(
                "Clip \"{}\" is on a track that no longer exists.",
                c.name
            ));
        }
    }

    let mut parts: Vec<String> = Vec::new();
    let mut inputs: Vec<Vec<String>> = Vec::new();
    let mut audio_labels: Vec<String> = Vec::new();
    let mut audio_k = 0usize;
    let mut layer_j = 0usize;
    let mut prev_label = "vcbase".to_string();
    parts.push(format!(
        "color=c=0x{}:s={}x{}:r={:.6}:d={:.4},format=rgba[vcbase]",
        bg, out_w, out_h, fps, total
    ));

    for track in project.tracks.iter().rev() {
        let mut clips: Vec<&ClipDto> = project
            .clips
            .iter()
            .filter(|c| c.track_id == track.id)
            .collect();
        clips.sort_by(|a, b| {
            a.start
                .partial_cmp(&b.start)
                .unwrap_or(std::cmp::Ordering::Equal)
        });
        let track_vol = track.volume.unwrap_or(1.0);
        let track_vol = if track_vol.is_finite() {
            track_vol.clamp(0.0, 4.0)
        } else {
            1.0
        };
        for c in clips {
            if !c.start.is_finite() || !c.duration.is_finite() || c.duration <= 0.0 {
                continue;
            }
            let start = c.start.max(0.0);
            let dur = c.duration;
            let end = start + dur;
            let kind = c.kind.as_str();
            if !matches!(kind, "video" | "image" | "text" | "audio") {
                return Err(format!(
                    "Clip \"{}\" has an unsupported type ({}).",
                    c.name, c.kind
                ));
            }
            let m: Option<&MediaDto> = if kind == "video" || kind == "image" || kind == "audio" {
                let id = c.media_id.as_deref().unwrap_or("");
                Some(media.get(id).copied().ok_or_else(|| {
                    format!("Clip \"{}\" is not linked to a media file.", c.name)
                })?)
            } else {
                None
            };
            if kind == "audio" {
                let mm = m.unwrap();
                if !mm.has_audio {
                    return Err(format!(
                        "Audio clip \"{}\" points to a file that has no audio.",
                        c.name
                    ));
                }
            }
            let visual_kind = matches!(kind, "video" | "image" | "text");
            let need_video = visual_kind && !track.hidden;
            let need_audio = if kind == "video" || kind == "audio" {
                let mm = m.unwrap();
                mm.has_audio
                    && !track.muted
                    && !c.muted
                    && c.volume.is_finite()
                    && c.volume > 0.0001
            } else {
                false
            };

            let mut input_idx: Option<usize> = None;

            if kind == "video" || kind == "audio" || kind == "image" {
                let mm = m.unwrap();
                let path = mm.path.clone();
                if path.is_empty() || !Path::new(&path).is_file() {
                    return Err(format!(
                        "The source file for clip \"{}\" is missing:\n{}",
                        c.name, path
                    ));
                }
                if kind == "video" {
                    let speed = sanitize_speed(c.speed);
                    if need_video || need_audio {
                        let ia: Vec<String> = vec![
                            "-ss".into(),
                            format!("{:.4}", c.in_point.max(0.0)),
                            "-t".into(),
                            format!("{:.4}", (dur * speed + 0.05).max(0.05)),
                            "-i".into(),
                            path,
                        ];
                        input_idx = Some(inputs.len());
                        inputs.push(ia);
                    }
                } else if kind == "audio" {
                    let speed = sanitize_speed(c.speed);
                    if need_audio {
                        let ia: Vec<String> = vec![
                            "-ss".into(),
                            format!("{:.4}", c.in_point.max(0.0)),
                            "-t".into(),
                            format!("{:.4}", (dur * speed + 0.05).max(0.05)),
                            "-i".into(),
                            path,
                        ];
                        input_idx = Some(inputs.len());
                        inputs.push(ia);
                    }
                } else if need_video {
                    let ia: Vec<String> = vec![
                        "-loop".into(),
                        "1".into(),
                        "-framerate".into(),
                        format!("{:.6}", fps),
                        "-t".into(),
                        format!("{:.4}", dur + 0.1),
                        "-i".into(),
                        path,
                    ];
                    input_idx = Some(inputs.len());
                    inputs.push(ia);
                }
            } else if kind == "text" {
                let path = c.text_overlay_path.clone().unwrap_or_default();
                if path.is_empty() || !Path::new(&path).is_file() {
                    return Err(format!(
                        "The rendered image for text clip \"{}\" is missing. Open the clip and apply the text again.",
                        c.name
                    ));
                }
                if need_video {
                    let ia: Vec<String> = vec![
                        "-loop".into(),
                        "1".into(),
                        "-framerate".into(),
                        format!("{:.6}", fps),
                        "-t".into(),
                        format!("{:.4}", dur + 0.1),
                        "-i".into(),
                        path,
                    ];
                    input_idx = Some(inputs.len());
                    inputs.push(ia);
                }
            }

            if need_audio {
                if let Some(idx) = input_idx {
                    let speed = sanitize_speed(c.speed);
                    let mut af: Vec<String> = vec![
                        "asetpts=PTS-STARTPTS".into(),
                        "aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo"
                            .into(),
                    ];
                    if (speed - 1.0).abs() > 0.0005 {
                        let mut sp = speed;
                        while sp > 2.0001 {
                            af.push("atempo=2.0".into());
                            sp /= 2.0;
                        }
                        while sp < 0.4999 {
                            af.push("atempo=0.5".into());
                            sp /= 0.5;
                        }
                        af.push(format!("atempo={:.6}", sp));
                    }
                    let vol = c.volume.clamp(0.0, 4.0) * track_vol;
                    if (vol - 1.0).abs() > 0.0005 {
                        af.push(format!("volume={:.4}", vol));
                    }
                    let fi = clip_fade(c.audio_fade_in, dur);
                    let fo = clip_fade(c.audio_fade_out, dur);
                    let fo = fo.min((dur - fi).max(0.0));
                    if fi > 0.005 {
                        af.push(format!("afade=t=in:st=0:d={:.4}", fi));
                    }
                    if fo > 0.005 {
                        af.push(format!("afade=t=out:st={:.4}:d={:.4}", (dur - fo).max(0.0), fo));
                    }
                    let ms = (start * 1000.0).round() as u64;
                    if ms > 0 {
                        af.push(format!("adelay={}:all=1", ms));
                    }
                    let label = format!("aud{}", audio_k);
                    audio_k += 1;
                    parts.push(format!("[{}:a:0]{}[{}]", idx, af.join(","), label));
                    audio_labels.push(label);
                }
            }

            if need_video {
                if let Some(idx) = input_idx {
                    let j = layer_j;
                    layer_j += 1;
                    let vl = format!("vl{}", j);
                    let ov = format!("ov{}", j);
                    let mut chain = FChain::new(&format!("c{}", j), format!("{}:v:0", idx));
                    build_video_chain(&mut chain, c, m, kind, out_w, out_h, fps)?;

                    let mut a_in = clip_fade(c.fade_in, dur);
                    let mut a_out = clip_fade(c.fade_out, dur);
                    let mut w_in = 0.0f64;
                    let mut w_out = 0.0f64;
                    if let Some(t) = &c.transition_in {
                        let d = clip_fade(t.duration, dur);
                        if d > 0.005 {
                            if is_alpha_transition(&t.kind) {
                                a_in = a_in.max(d);
                            } else if t.kind == "dipWhite" {
                                w_in = d;
                            }
                        }
                    }
                    if let Some(t) = &c.transition_out {
                        let d = clip_fade(t.duration, dur);
                        if d > 0.005 {
                            if is_alpha_transition(&t.kind) {
                                a_out = a_out.max(d);
                            } else if t.kind == "dipWhite" {
                                w_out = d;
                            }
                        }
                    }
                    if a_in + a_out > dur && a_in + a_out > 0.0 {
                        let f = dur / (a_in + a_out);
                        a_in *= f;
                        a_out *= f;
                    }
                    if c.opacity.is_finite() && c.opacity < 0.999 {
                        chain.add(format!(
                            "colorchannelmixer=aa={:.4}",
                            c.opacity.clamp(0.0, 1.0)
                        ));
                    }
                    if a_in > 0.005 {
                        chain.add(format!("fade=t=in:st=0:d={:.4}:alpha=1", a_in));
                    }
                    if a_out > 0.005 {
                        chain.add(format!(
                            "fade=t=out:st={:.4}:d={:.4}:alpha=1",
                            (dur - a_out).max(0.0),
                            a_out
                        ));
                    }
                    if w_in > 0.005 {
                        chain.add(format!("fade=t=in:st=0:d={:.4}:color=white", w_in));
                    }
                    if w_out > 0.005 {
                        chain.add(format!(
                            "fade=t=out:st={:.4}:d={:.4}:color=white",
                            (dur - w_out).max(0.0),
                            w_out
                        ));
                    }
                    if start > 0.00001 {
                        chain.add(format!("setpts=PTS+{:.6}/TB", start));
                    }
                    chain.flush(&vl);
                    parts.extend(chain.parts);

                    let (x_expr, y_expr) = build_overlay_pos(c, start, end, dur);
                    parts.push(format!(
                        "[{}][{}]overlay=x='{}':y='{}':eof_action=pass:repeatlast=0:enable='gte(t,{:.5})*lt(t,{:.5})'[{}]",
                        prev_label, vl, x_expr, y_expr, start, end, ov
                    ));
                    prev_label = ov;
                }
            }
        }
    }

    parts.push(format!("[{}]format=yuv420p[vout]", prev_label));

    let audio_out = !audio_labels.is_empty();
    if audio_out {
        if audio_labels.len() == 1 {
            parts.push(format!(
                "[{}]apad=whole_dur={:.4},atrim=duration={:.4},alimiter=limit=0.97[aout]",
                audio_labels[0], total, total
            ));
        } else {
            let ins: String = audio_labels.iter().map(|l| format!("[{}]", l)).collect();
            parts.push(format!(
                "{}amix=inputs={}:duration=longest:normalize=0,alimiter=limit=0.97,apad=whole_dur={:.4},atrim=duration={:.4}[aout]",
                ins,
                audio_labels.len(),
                total,
                total
            ));
        }
    }

    Ok(BuiltPlan {
        total_dur: total,
        inputs,
        filter: parts.join(";\n"),
        audio_out,
    })
}

#[derive(Clone, Debug)]
struct EncoderPlan {
    label: String,
    args: Vec<String>,
}

fn quality_crf(q: &str) -> i32 {
    match q.trim().to_lowercase().as_str() {
        "best" => 15,
        "high" => 18,
        "balanced" | "standard" | "medium" | "good" => 21,
        "small" | "low" | "compact" => 26,
        _ => 21,
    }
}

fn default_preset(q: &str) -> &'static str {
    match q.trim().to_lowercase().as_str() {
        "best" => "slow",
        "small" | "low" | "compact" => "veryfast",
        _ => "medium",
    }
}

fn sanitize_preset(p: &str, fallback: &str) -> String {
    match p.trim().to_lowercase().as_str() {
        "ultrafast" | "superfast" | "veryfast" | "faster" | "fast" | "medium" | "slow"
        | "slower" | "veryslow" | "placebo" => p.trim().to_lowercase(),
        _ => fallback.to_string(),
    }
}

fn sw_video_args(codec: &str, preset: &str, crf: i32, bitrate: u32, quality: &str) -> Vec<String> {
    let mut a: Vec<String> = Vec::new();
    match codec {
        "vp9" => {
            let cpu = match quality.trim().to_lowercase().as_str() {
                "best" => 1,
                "small" | "low" | "compact" => 4,
                _ => 2,
            };
            a.extend([
                "-c:v".into(),
                "libvpx-vp9".into(),
                "-deadline".into(),
                "good".into(),
                "-cpu-used".into(),
                cpu.to_string(),
                "-row-mt".into(),
                "1".into(),
            ]);
            if bitrate > 0 {
                a.extend([
                    "-b:v".into(),
                    format!("{}k", bitrate),
                    "-maxrate".into(),
                    format!("{}k", bitrate),
                    "-bufsize".into(),
                    format!("{}k", bitrate * 2),
                    "-crf".into(),
                    crf.min(32).to_string(),
                ]);
            } else {
                a.extend([
                    "-crf".into(),
                    crf.to_string(),
                    "-b:v".into(),
                    "0k".into(),
                ]);
            }
            a.extend(["-pix_fmt".into(), "yuv420p".into()]);
        }
        "hevc" => {
            a.extend([
                "-c:v".into(),
                "libx265".into(),
                "-preset".into(),
                preset.into(),
                "-x265-params".into(),
                "log-level=error".into(),
                "-tag:v".into(),
                "hvc1".into(),
                "-pix_fmt".into(),
                "yuv420p".into(),
            ]);
            if bitrate > 0 {
                a.extend([
                    "-b:v".into(),
                    format!("{}k", bitrate),
                    "-maxrate".into(),
                    format!("{}k", bitrate),
                    "-bufsize".into(),
                    format!("{}k", bitrate * 2),
                ]);
            } else {
                a.extend(["-crf".into(), crf.to_string()]);
            }
        }
        _ => {
            a.extend([
                "-c:v".into(),
                "libx264".into(),
                "-preset".into(),
                preset.into(),
                "-pix_fmt".into(),
                "yuv420p".into(),
            ]);
            if bitrate > 0 {
                a.extend([
                    "-b:v".into(),
                    format!("{}k", bitrate),
                    "-maxrate".into(),
                    format!("{}k", bitrate),
                    "-bufsize".into(),
                    format!("{}k", bitrate * 2),
                ]);
            } else {
                a.extend(["-crf".into(), crf.to_string()]);
            }
        }
    }
    a
}

fn hw_video_args(enc: &str, preset: &str, crf: i32, bitrate: u32) -> Vec<String> {
    let mut a: Vec<String> = vec!["-c:v".into(), enc.into()];
    match enc {
        "h264_nvenc" | "hevc_nvenc" => {
            a.extend(["-preset".into(), "p4".into(), "-tune".into(), "hq".into()]);
            if bitrate > 0 {
                a.extend([
                    "-rc".into(),
                    "vbr".into(),
                    "-b:v".into(),
                    format!("{}k", bitrate),
                    "-maxrate".into(),
                    format!("{}k", bitrate),
                    "-bufsize".into(),
                    format!("{}k", bitrate * 2),
                ]);
            } else {
                a.extend([
                    "-rc".into(),
                    "vbr".into(),
                    "-cq".into(),
                    crf.to_string(),
                    "-b:v".into(),
                    "0".into(),
                ]);
            }
            a.extend(["-pix_fmt".into(), "yuv420p".into()]);
        }
        "h264_qsv" | "hevc_qsv" => {
            let qp = match preset {
                "ultrafast" | "superfast" | "veryfast" | "faster" => "veryfast",
                "fast" => "faster",
                "slow" | "slower" | "veryslow" | "placebo" => "slow",
                _ => "medium",
            };
            a.extend(["-preset".into(), qp.into()]);
            if bitrate > 0 {
                a.extend([
                    "-b:v".into(),
                    format!("{}k", bitrate),
                    "-maxrate".into(),
                    format!("{}k", bitrate),
                    "-bufsize".into(),
                    format!("{}k", bitrate * 2),
                ]);
            } else {
                a.extend(["-global_quality".into(), crf.to_string()]);
            }
            a.extend(["-pix_fmt".into(), "nv12".into()]);
        }
        "h264_amf" | "hevc_amf" => {
            a.extend(["-quality".into(), "balanced".into()]);
            if bitrate > 0 {
                a.extend([
                    "-rc".into(),
                    "vbr_peak".into(),
                    "-b:v".into(),
                    format!("{}k", bitrate),
                    "-maxrate".into(),
                    format!("{}k", bitrate),
                    "-bufsize".into(),
                    format!("{}k", bitrate * 2),
                ]);
            } else {
                a.extend([
                    "-rc".into(),
                    "cqp".into(),
                    "-qp_i".into(),
                    crf.to_string(),
                    "-qp_p".into(),
                    crf.to_string(),
                    "-qp_b".into(),
                    crf.to_string(),
                ]);
            }
            a.extend(["-pix_fmt".into(), "yuv420p".into()]);
        }
        _ => {}
    }
    a
}

fn run_with_timeout(mut cmd: Command, secs: u64) -> bool {
    let mut child = match cmd
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
    {
        Ok(c) => c,
        Err(_) => return false,
    };
    let start = Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(status)) => return status.success(),
            Ok(None) => {
                if start.elapsed() > Duration::from_secs(secs) {
                    let _ = child.kill();
                    let _ = child.wait();
                    return false;
                }
                thread::sleep(Duration::from_millis(40));
            }
            Err(_) => return false,
        }
    }
}

fn test_hw_encoder(enc: &str) -> bool {
    let paths = match ffmpeg_paths() {
        Ok(p) => p,
        Err(_) => return false,
    };
    let mut cmd = Command::new(&paths.ffmpeg);
    let mut args: Vec<String> = vec![
        "-v".into(),
        "error".into(),
        "-nostdin".into(),
        "-f".into(),
        "lavfi".into(),
        "-i".into(),
        "testsrc2=s=256x144:r=25:d=0.4".into(),
        "-an".into(),
    ];
    args.extend(hw_video_args(enc, "medium", 26, 0));
    args.extend(["-f".into(), "null".into(), "-".into()]);
    cmd.args(&args);
    hide_console_window(&mut cmd);
    run_with_timeout(cmd, 15)
}

pub fn detect_hardware() -> Vec<String> {
    static HW: OnceLock<Vec<String>> = OnceLock::new();
    HW.get_or_init(|| {
        let encs = [
            "h264_nvenc",
            "hevc_nvenc",
            "h264_qsv",
            "hevc_qsv",
            "h264_amf",
            "hevc_amf",
        ];
        let mut found: Vec<String> = Vec::new();
        thread::scope(|scope| {
            let mut handles = Vec::new();
            for enc in encs {
                handles.push(scope.spawn(move || (enc, test_hw_encoder(enc))));
            }
            for h in handles {
                if let Ok((enc, true)) = h.join() {
                    found.push(enc.to_string());
                }
            }
        });
        found
    })
    .clone()
}

fn encoder_plans(req: &ExportRequest) -> Result<Vec<EncoderPlan>, String> {
    let format = req.format.trim().to_lowercase();
    if !matches!(format.as_str(), "mp4" | "mov" | "webm") {
        return Err(format!("Unsupported export format \"{}\".", req.format));
    }
    let mut codec = req.codec.trim().to_lowercase();
    if format == "webm" {
        codec = "vp9".into();
    }
    if !matches!(codec.as_str(), "h264" | "hevc" | "vp9") {
        return Err(format!("Unsupported video codec \"{}\".", req.codec));
    }
    if format != "webm" && codec == "vp9" {
        return Err(
            "VP9 video is exported in the WebM format. Pick WebM, or H.264 / HEVC for MP4 and MOV."
                .into(),
        );
    }
    let quality = req.quality.clone().unwrap_or_else(|| "balanced".into());
    let crf = req
        .crf
        .filter(|c| c.is_finite())
        .map(|c| c.round() as i32)
        .unwrap_or_else(|| quality_crf(&quality))
        .clamp(0, 51);
    let bitrate: u32 = match req.bitrate_kbps {
        Some(b) if b.is_finite() && b > 0.0 => (b.round() as u32).clamp(64, 200_000),
        _ => 0,
    };
    let preset_in = req.preset.clone().unwrap_or_default().to_lowercase();
    let preset = if preset_in.is_empty() {
        default_preset(&quality).to_string()
    } else {
        sanitize_preset(&preset_in, default_preset(&quality))
    };

    let mut plans: Vec<EncoderPlan> = Vec::new();
    if format == "webm" {
        plans.push(EncoderPlan {
            label: "VP9 video (libvpx)".into(),
            args: sw_video_args("vp9", &preset, crf, bitrate, &quality),
        });
        return Ok(plans);
    }

    let label_for = |enc: &str| -> String {
        let fam = if enc.ends_with("_nvenc") {
            "NVIDIA NVENC"
        } else if enc.ends_with("_qsv") {
            "Intel Quick Sync"
        } else {
            "AMD AMF"
        };
        let codec_name = if enc.starts_with("hevc") { "HEVC" } else { "H.264" };
        format!("{} {}", fam, codec_name)
    };

    let hw_pref = req
        .hardware
        .clone()
        .unwrap_or_else(|| "auto".into())
        .trim()
        .to_lowercase();
    let families: Vec<&str> = match hw_pref.as_str() {
        "nvenc" => vec!["nvenc"],
        "qsv" => vec!["qsv"],
        "amf" => vec!["amf"],
        "auto" => vec!["nvenc", "qsv", "amf"],
        _ => vec![],
    };
    if !families.is_empty() {
        let supported = detect_hardware();
        for fam in families {
            let enc = match (fam, codec.as_str()) {
                ("nvenc", "hevc") => "hevc_nvenc",
                ("nvenc", _) => "h264_nvenc",
                ("qsv", "hevc") => "hevc_qsv",
                ("qsv", _) => "h264_qsv",
                ("amf", "hevc") => "hevc_amf",
                ("amf", _) => "h264_amf",
                _ => continue,
            };
            if supported.iter().any(|s| s == enc) {
                plans.push(EncoderPlan {
                    label: label_for(enc),
                    args: hw_video_args(enc, &preset, crf, bitrate),
                });
            }
        }
    }
    match codec.as_str() {
        "hevc" => plans.push(EncoderPlan {
            label: "HEVC video (x265)".into(),
            args: sw_video_args("hevc", &preset, crf, bitrate, &quality),
        }),
        _ => plans.push(EncoderPlan {
            label: "H.264 video (x264)".into(),
            args: sw_video_args("h264", &preset, crf, bitrate, &quality),
        }),
    }
    Ok(plans)
}

fn audio_codec_args(req: &ExportRequest, format: &str) -> Vec<String> {
    let br_in = req
        .audio_bitrate_kbps
        .filter(|b| b.is_finite() && *b > 0.0)
        .map(|b| b.round() as u32)
        .unwrap_or(192)
        .clamp(48, 512);
    if format == "webm" {
        return vec![
            "-c:a".into(),
            "libopus".into(),
            "-b:a".into(),
            format!("{}k", br_in),
            "-ar".into(),
            "48000".into(),
            "-ac".into(),
            "2".into(),
        ];
    }
    let codec = req
        .audio_codec
        .clone()
        .unwrap_or_else(|| "aac".into())
        .trim()
        .to_lowercase();
    match codec.as_str() {
        "mp3" => vec![
            "-c:a".into(),
            "libmp3lame".into(),
            "-b:a".into(),
            format!("{}k", br_in),
            "-ar".into(),
            "48000".into(),
            "-ac".into(),
            "2".into(),
        ],
        _ => vec![
            "-c:a".into(),
            "aac".into(),
            "-b:a".into(),
            format!("{}k", br_in),
            "-ar".into(),
            "48000".into(),
            "-ac".into(),
            "2".into(),
        ],
    }
}

struct JobHandle {
    cancel: Arc<AtomicBool>,
    child: Arc<Mutex<Option<Child>>>,
}

static JOBS: OnceLock<Mutex<HashMap<String, JobHandle>>> = OnceLock::new();

fn jobs() -> &'static Mutex<HashMap<String, JobHandle>> {
    JOBS.get_or_init(|| Mutex::new(HashMap::new()))
}

pub fn cancel_export(job_id: &str) -> bool {
    let handle = jobs()
        .lock()
        .ok()
        .and_then(|m| m.get(job_id).map(|h| (h.cancel.clone(), h.child.clone())));
    match handle {
        Some((cancel, child)) => {
            cancel.store(true, Ordering::SeqCst);
            if let Ok(mut g) = child.lock() {
                if let Some(ch) = g.as_mut() {
                    let _ = ch.kill();
                }
            }
            true
        }
        None => false,
    }
}

fn emit_done(app: &Option<AppHandle>, d: &ExportDone) {
    if let Some(a) = app {
        let _ = a.emit("export://done", d);
    }
}

fn parse_hms(s: &str) -> Option<f64> {
    let mut parts = s.trim().split(':');
    let h: f64 = parts.next()?.trim().parse().ok()?;
    let m: f64 = parts.next()?.trim().parse().ok()?;
    let sec: f64 = parts.next()?.trim().parse().ok()?;
    Some(h * 3600.0 + m * 60.0 + sec)
}

pub fn run_export(app: Option<AppHandle>, req: ExportRequest) -> Result<ExportOutcome, String> {
    let started = Instant::now();
    let job_id = req.job_id.clone();
    let out_path = req.output_path.trim().to_string();

    if out_path.is_empty() {
        let msg = "Choose where to save the exported video.".to_string();
        emit_done(
            &app,
            &ExportDone {
                job_id: job_id.clone(),
                success: false,
                cancelled: false,
                output_path: out_path.clone(),
                error: Some(msg.clone()),
                encoder: String::new(),
                elapsed_ms: 0,
                file_size: 0,
            },
        );
        return Err(msg);
    }

    let out_p = PathBuf::from(&out_path);

    let plan = match build_plan(&req) {
        Ok(p) => p,
        Err(msg) => {
            emit_done(
                &app,
                &ExportDone {
                    job_id: job_id.clone(),
                    success: false,
                    cancelled: false,
                    output_path: out_path.clone(),
                    error: Some(msg.clone()),
                    encoder: String::new(),
                    elapsed_ms: started.elapsed().as_millis() as u64,
                    file_size: 0,
                },
            );
            return Err(msg);
        }
    };
    let plans = match encoder_plans(&req) {
        Ok(p) => p,
        Err(msg) => {
            emit_done(
                &app,
                &ExportDone {
                    job_id: job_id.clone(),
                    success: false,
                    cancelled: false,
                    output_path: out_path.clone(),
                    error: Some(msg.clone()),
                    encoder: String::new(),
                    elapsed_ms: started.elapsed().as_millis() as u64,
                    file_size: 0,
                },
            );
            return Err(msg);
        }
    };
    let paths = match ffmpeg_paths() {
        Ok(p) => p,
        Err(msg) => {
            emit_done(
                &app,
                &ExportDone {
                    job_id: job_id.clone(),
                    success: false,
                    cancelled: false,
                    output_path: out_path.clone(),
                    error: Some(msg.clone()),
                    encoder: String::new(),
                    elapsed_ms: started.elapsed().as_millis() as u64,
                    file_size: 0,
                },
            );
            return Err(msg);
        }
    };
    if let Some(parent) = out_p.parent() {
        if !parent.as_os_str().is_empty() {
            if let Err(e) = ensure_dir(parent) {
                let msg = format!("Cannot write to the export folder: {}", e);
                emit_done(
                    &app,
                    &ExportDone {
                        job_id: job_id.clone(),
                        success: false,
                        cancelled: false,
                        output_path: out_path.clone(),
                        error: Some(msg.clone()),
                        encoder: String::new(),
                        elapsed_ms: started.elapsed().as_millis() as u64,
                        file_size: 0,
                    },
                );
                return Err(msg);
            }
        }
    }
    if out_p.is_dir() {
        let msg = "The export path is a folder. Choose a file name.".to_string();
        emit_done(
            &app,
            &ExportDone {
                job_id: job_id.clone(),
                success: false,
                cancelled: false,
                output_path: out_path.clone(),
                error: Some(msg.clone()),
                encoder: String::new(),
                elapsed_ms: 0,
                file_size: 0,
            },
        );
        return Err(msg);
    }

    if let Err(e) = ensure_dir(&temp_dir()) {
        emit_done(
            &app,
            &ExportDone {
                job_id: job_id.clone(),
                success: false,
                cancelled: false,
                output_path: out_path.clone(),
                error: Some(e.clone()),
                encoder: String::new(),
                elapsed_ms: 0,
                file_size: 0,
            },
        );
        return Err(e);
    }
    let filter_file = temp_dir().join(format!(
        "export-{}-{}.txt",
        sanitize_token(&job_id),
        now_ms()
    ));
    if let Err(e) = fs::write(&filter_file, plan.filter.as_bytes()) {
        let msg = format!("Could not prepare the export: {}", e);
        emit_done(
            &app,
            &ExportDone {
                job_id: job_id.clone(),
                success: false,
                cancelled: false,
                output_path: out_path.clone(),
                error: Some(msg.clone()),
                encoder: String::new(),
                elapsed_ms: 0,
                file_size: 0,
            },
        );
        return Err(msg);
    }

    let res = run_attempts(&app, &req, &plan, &plans, &paths, &filter_file, &out_p, started, &job_id);
    let _ = fs::remove_file(&filter_file);
    res
}

#[allow(clippy::too_many_arguments)]
fn run_attempts(
    app: &Option<AppHandle>,
    req: &ExportRequest,
    plan: &BuiltPlan,
    plans: &[EncoderPlan],
    paths: &FfmpegPaths,
    filter_file: &Path,
    out_p: &Path,
    started: Instant,
    job_id: &str,
) -> Result<ExportOutcome, String> {
    let format = req.format.trim().to_lowercase();
    let out_path = out_p.to_string_lossy().to_string();
    let file_name = out_p
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("export")
        .to_string();
    let parent = out_p
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .map(|p| p.to_path_buf())
        .unwrap_or_else(|| PathBuf::from("."));
    let ext = out_p
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("mp4")
        .to_string();
    let part_path = parent.join(format!(
        ".{}.{}.part.{}",
        file_name,
        sanitize_token(job_id),
        ext
    ));

    let cancel = Arc::new(AtomicBool::new(false));
    let child_cell: Arc<Mutex<Option<Child>>> = Arc::new(Mutex::new(None));
    jobs().lock().unwrap().insert(
        job_id.to_string(),
        JobHandle { cancel: cancel.clone(), child: child_cell.clone() },
    );

    let mut last_err: Option<String> = None;
    let mut last_label = String::new();

    for p in plans {
        if cancel.load(Ordering::SeqCst) {
            break;
        }
        last_label = p.label.clone();
        let _ = fs::remove_file(&part_path);

        let mut args: Vec<String> = vec![
            "-hide_banner".into(),
            "-nostdin".into(),
            "-y".into(),
            "-loglevel".into(),
            "error".into(),
            "-progress".into(),
            "pipe:1".into(),
            "-nostats".into(),
        ];
        for inp in &plan.inputs {
            args.extend(inp.iter().cloned());
        }
        args.push("-/filter_complex".into());
        args.push(filter_file.to_string_lossy().to_string());
        args.push("-map".into());
        args.push("[vout]".into());
        if plan.audio_out {
            args.push("-map".into());
            args.push("[aout]".into());
        }
        args.extend(p.args.iter().cloned());
        if plan.audio_out {
            args.extend(audio_codec_args(req, &format));
        } else {
            args.push("-an".into());
        }
        args.push("-t".into());
        args.push(format!("{:.4}", plan.total_dur));
        if format == "mp4" || format == "mov" {
            args.push("-movflags".into());
            args.push("+faststart".into());
        }
        args.push("-max_muxing_queue_size".into());
        args.push("4096".into());
        args.push(part_path.to_string_lossy().to_string());

        let mut cmd = Command::new(&paths.ffmpeg);
        cmd.args(&args)
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        hide_console_window(&mut cmd);
        let mut child = match cmd.spawn() {
            Ok(c) => c,
            Err(e) => {
                last_err = Some(format!("Could not start FFmpeg: {}", e));
                continue;
            }
        };
        let stdout = child.stdout.take();
        let stderr = child.stderr.take();
        if let Ok(mut g) = child_cell.lock() {
            *g = Some(child);
        }

        let err_handle = thread::spawn(move || {
            let mut buf: Vec<u8> = Vec::new();
            if let Some(mut s) = stderr {
                let mut tmp = [0u8; 8192];
                loop {
                    match s.read(&mut tmp) {
                        Ok(0) | Err(_) => break,
                        Ok(n) => {
                            if buf.len() < 512 * 1024 {
                                buf.extend_from_slice(&tmp[..n]);
                            }
                        }
                    }
                }
            }
            String::from_utf8_lossy(&buf).to_string()
        });

        let mut time_sec = 0.0f64;
        let mut cur_fps = 0.0f64;
        let mut speed = 0.0f64;
        let mut last_emit = Instant::now() - Duration::from_secs(1);
        if let Some(out) = stdout {
            let reader = BufReader::new(out);
            for line in reader.lines() {
                let Ok(line) = line else { break };
                let Some((k, v)) = line.split_once('=') else {
                    continue;
                };
                let v = v.trim();
                match k.trim() {
                    "out_time_us" | "out_time_ms" => {
                        if let Ok(us) = v.parse::<i64>() {
                            if us >= 0 {
                                time_sec = us as f64 / 1_000_000.0;
                            }
                        }
                    }
                    "out_time" => {
                        if time_sec <= 0.0001 {
                            if let Some(s) = parse_hms(v) {
                                time_sec = s;
                            }
                        }
                    }
                    "fps" => {
                        cur_fps = v.parse().unwrap_or(cur_fps);
                    }
                    "speed" => {
                        speed = v.trim_end_matches('x').trim().parse().unwrap_or(0.0);
                    }
                    _ => {}
                }
                if last_emit.elapsed() >= Duration::from_millis(120) {
                    last_emit = Instant::now();
                    if let Some(a) = app {
                        let time_c = if time_sec.is_finite() { time_sec.clamp(0.0, plan.total_dur) } else { 0.0 };
                        let pct = if plan.total_dur > 0.0 {
                            (time_c / plan.total_dur * 100.0).clamp(0.0, 100.0)
                        } else {
                            0.0
                        };
                        let eta = if speed > 0.01 {
                            Some((plan.total_dur - time_c).max(0.0) / speed)
                        } else {
                            None
                        };
                        let _ = a.emit(
                            "export://progress",
                            &ExportProgress {
                                job_id: job_id.to_string(),
                                percent: pct,
                                time_sec: time_c,
                                total_sec: plan.total_dur,
                                fps: cur_fps,
                                speed,
                                eta_sec: eta,
                                encoder: p.label.clone(),
                            },
                        );
                    }
                }
            }
        }

        let exit_status = loop {
            let mut guard = child_cell.lock().unwrap();
            let done = if let Some(ch) = guard.as_mut() {
                match ch.try_wait() {
                    Ok(Some(st)) => Some(Some(st)),
                    Ok(None) => None,
                    Err(_) => Some(None),
                }
            } else {
                Some(None)
            };
            drop(guard);
            if let Some(st) = done {
                break st;
            }
            thread::sleep(Duration::from_millis(15));
        };
        let stderr_text = err_handle.join().unwrap_or_default();
        if let Ok(mut g) = child_cell.lock() {
            *g = None;
        }
        let cancelled = cancel.load(Ordering::SeqCst);

        if let Some(st) = exit_status {
            if st.success() && part_path.is_file() {
                if out_p.exists() {
                    let _ = fs::remove_file(out_p);
                }
                if let Err(e) = fs::rename(&part_path, out_p) {
                    let _ = fs::remove_file(&part_path);
                    let msg = format!(
                        "Could not save the exported video (is it open in another program?): {}",
                        e
                    );
                    jobs().lock().unwrap().remove(job_id);
                    emit_done(
                        app,
                        &ExportDone {
                            job_id: job_id.to_string(),
                            success: false,
                            cancelled: false,
                            output_path: out_path.clone(),
                            error: Some(msg.clone()),
                            encoder: p.label.clone(),
                            elapsed_ms: started.elapsed().as_millis() as u64,
                            file_size: 0,
                        },
                    );
                    return Err(msg);
                }
                let file_size = fs::metadata(out_p).map(|m| m.len()).unwrap_or(0);
                jobs().lock().unwrap().remove(job_id);
                let elapsed_ms = started.elapsed().as_millis() as u64;
                let outcome = ExportOutcome {
                    job_id: job_id.to_string(),
                    output_path: out_path.clone(),
                    cancelled: false,
                    encoder: p.label.clone(),
                    elapsed_ms,
                    file_size,
                };
                emit_done(
                    app,
                    &ExportDone {
                        job_id: job_id.to_string(),
                        success: true,
                        cancelled: false,
                        output_path: out_path.clone(),
                        error: None,
                        encoder: p.label.clone(),
                        elapsed_ms,
                        file_size,
                    },
                );
                return Ok(outcome);
            }
        }
        let _ = fs::remove_file(&part_path);
        if cancelled {
            break;
        }
        last_err = Some(format!(
            "{} encoder failed: {}",
            p.label,
            tail(&stderr_text, 400)
        ));
    }

    jobs().lock().unwrap().remove(job_id);

    if cancel.load(Ordering::SeqCst) {
        let elapsed_ms = started.elapsed().as_millis() as u64;
        let outcome = ExportOutcome {
            job_id: job_id.to_string(),
            output_path: out_path.clone(),
            cancelled: true,
            encoder: last_label.clone(),
            elapsed_ms,
            file_size: 0,
        };
        emit_done(
            app,
            &ExportDone {
                job_id: job_id.to_string(),
                success: false,
                cancelled: true,
                output_path: out_path.clone(),
                error: None,
                encoder: last_label,
                elapsed_ms,
                file_size: 0,
            },
        );
        return Ok(outcome);
    }

    let msg = format!(
        "Export failed. {}",
        last_err.unwrap_or_else(|| "The encoder stopped unexpectedly.".to_string())
    );
    emit_done(
        app,
        &ExportDone {
            job_id: job_id.to_string(),
            success: false,
            cancelled: false,
            output_path: out_path.clone(),
            error: Some(msg.clone()),
            encoder: last_label,
            elapsed_ms: started.elapsed().as_millis() as u64,
            file_size: 0,
        },
    );
    Err(msg)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::media::probe;

    fn run_ffmpeg(args: &[String]) -> String {
        let paths = ffmpeg_paths().expect("ffmpeg available");
        let mut cmd = Command::new(&paths.ffmpeg);
        cmd.args(args);
        hide_console_window(&mut cmd);
        let out = cmd.output().expect("ffmpeg runs");
        assert!(
            out.status.success(),
            "ffmpeg failed: {}",
            String::from_utf8_lossy(&out.stderr)
        );
        String::from_utf8_lossy(&out.stdout).to_string()
    }

    fn make_video(path: &Path, w: u32, h: u32, dur: f64) {
        let p = path.to_string_lossy().to_string();
        let args: Vec<String> = vec![
            "-y".into(),
            "-f".into(),
            "lavfi".into(),
            "-i".into(),
            format!("testsrc2=s={}x{}:r=30:d={}", w, h, dur),
            "-f".into(),
            "lavfi".into(),
            "-i".into(),
            format!("sine=frequency=440:sample_rate=48000:duration={}", dur),
            "-c:v".into(),
            "libx264".into(),
            "-preset".into(),
            "ultrafast".into(),
            "-pix_fmt".into(),
            "yuv420p".into(),
            "-c:a".into(),
            "aac".into(),
            "-b:a".into(),
            "128k".into(),
            "-shortest".into(),
            p,
        ];
        run_ffmpeg(&args);
    }

    fn make_overlay_png(path: &Path) {
        let p = path.to_string_lossy().to_string();
        let args: Vec<String> = vec![
            "-y".into(),
            "-f".into(),
            "lavfi".into(),
            "-i".into(),
            "color=c=white@0.0:s=1280x720,format=rgba,drawbox=x=340:y=250:w=600:h=220:color=0xFF6238@0.9:t=fill".into(),
            "-frames:v".into(),
            "1".into(),
            p,
        ];
        run_ffmpeg(&args);
    }

    fn media_from(id: &str, path: &Path) -> MediaDto {
        let info = probe(&path.to_string_lossy()).expect("probe works");
        MediaDto {
            id: id.to_string(),
            path: path.to_string_lossy().to_string(),
            kind: info.kind,
            name: info.name,
            width: info.width,
            height: info.height,
            duration: info.duration,
            has_audio: info.has_audio,
            has_video: info.has_video,
        }
    }

    fn build_fixture_project(dir: &Path) -> ProjectDto {
        let a = dir.join("first clip.mp4");
        let b = dir.join("second.mp4");
        let png = dir.join("title overlay.png");
        make_video(&a, 640, 360, 2.2);
        make_video(&b, 640, 480, 2.0);
        make_overlay_png(&png);

        let m1 = media_from("m1", &a);
        let m2 = media_from("m2", &b);
        let m3 = media_from("m3", &png);

        let tracks = vec![
            TrackDto { id: "t-text".into(), kind: "text".into(), name: "Text 1".into(), locked: false, muted: false, hidden: false, volume: None, height: None },
            TrackDto { id: "t-video".into(), kind: "video".into(), name: "Video 1".into(), locked: false, muted: false, hidden: false, volume: None, height: None },
            TrackDto { id: "t-audio".into(), kind: "audio".into(), name: "Audio 1".into(), locked: false, muted: false, hidden: false, volume: Some(1.0), height: None },
        ];

        let c1 = ClipDto {
            id: "c1".into(),
            track_id: "t-video".into(),
            kind: "video".into(),
            media_id: Some("m1".into()),
            name: "first clip".into(),
            start: 0.0,
            duration: 2.0,
            in_point: 0.0,
            speed: 0.8,
            opacity: 1.0,
            volume: 0.9,
            fade_in: 0.25,
            fade_out: 0.2,
            audio_fade_in: 0.1,
            audio_fade_out: 0.1,
            muted: false,
            transform: TransformDto::default(),
            crop: CropDto::default(),
            color: ColorDto {
                brightness: 5.0,
                contrast: 10.0,
                saturation: 10.0,
                temperature: 15.0,
                tint: 5.0,
                highlights: -5.0,
                shadows: 5.0,
                exposure: 2.0,
                gamma: 0.0,
                vibrance: 10.0,
                hue: 0.0,
            },
            effects: vec![
                EffectDto { kind: "vignette".into(), intensity: 30.0, enabled: true },
                EffectDto { kind: "grain".into(), intensity: 8.0, enabled: true },
            ],
            transition_in: Some(TransitionDto { kind: "fade".into(), duration: 0.2 }),
            transition_out: None,
            text_overlay_path: None,
        };

        let c2 = ClipDto {
            id: "c2".into(),
            track_id: "t-video".into(),
            kind: "video".into(),
            media_id: Some("m2".into()),
            name: "second".into(),
            start: 0.8,
            duration: 1.4,
            in_point: 0.2,
            speed: 1.0,
            opacity: 1.0,
            volume: 0.7,
            fade_in: 0.0,
            fade_out: 0.0,
            audio_fade_in: 0.0,
            audio_fade_out: 0.0,
            muted: false,
            transform: TransformDto { x: 40.0, y: -20.0, scale: 0.8, rotation: 6.0 },
            crop: CropDto { top: 0.05, right: 0.05, bottom: 0.05, left: 0.1 },
            color: ColorDto::default(),
            effects: vec![
                EffectDto { kind: "bw".into(), intensity: 60.0, enabled: true },
                EffectDto { kind: "glow".into(), intensity: 35.0, enabled: true },
                EffectDto { kind: "sharpen".into(), intensity: 40.0, enabled: true },
            ],
            transition_in: Some(TransitionDto { kind: "crossDissolve".into(), duration: 0.4 }),
            transition_out: Some(TransitionDto { kind: "slideLeft".into(), duration: 0.3 }),
            text_overlay_path: None,
        };

        let c3 = ClipDto {
            id: "c3".into(),
            track_id: "t-text".into(),
            kind: "text".into(),
            media_id: None,
            name: "Title".into(),
            start: 0.3,
            duration: 1.5,
            in_point: 0.0,
            speed: 1.0,
            opacity: 0.9,
            volume: 1.0,
            fade_in: 0.3,
            fade_out: 0.3,
            audio_fade_in: 0.0,
            audio_fade_out: 0.0,
            muted: false,
            transform: TransformDto { x: -120.0, y: 180.0, scale: 1.0, rotation: 0.0 },
            crop: CropDto::default(),
            color: ColorDto::default(),
            effects: vec![],
            transition_in: Some(TransitionDto { kind: "fade".into(), duration: 0.2 }),
            transition_out: None,
            text_overlay_path: Some(png.to_string_lossy().to_string()),
        };

        let c4 = ClipDto {
            id: "c4".into(),
            track_id: "t-audio".into(),
            kind: "audio".into(),
            media_id: Some("m1".into()),
            name: "voice".into(),
            start: 0.5,
            duration: 1.2,
            in_point: 0.3,
            speed: 1.0,
            opacity: 1.0,
            volume: 0.6,
            fade_in: 0.0,
            fade_out: 0.0,
            audio_fade_in: 0.2,
            audio_fade_out: 0.2,
            muted: false,
            transform: TransformDto::default(),
            crop: CropDto::default(),
            color: ColorDto::default(),
            effects: vec![],
            transition_in: None,
            transition_out: None,
            text_overlay_path: None,
        };

        ProjectDto {
            settings: ProjectSettingsDto { width: 1280, height: 720, fps: 30.0, background: "#101820".into() },
            tracks,
            clips: vec![c1, c2, c3, c4],
            media: vec![m1, m2, m3],
        }
    }

    #[test]
    fn export_smoke_mp4_webm_hevc() {
        let dir = std::env::temp_dir().join(format!("vcve smoke 'test' {}", now_ms()));
        fs::create_dir_all(&dir).unwrap();
        let project = build_fixture_project(&dir);
        let out_dir = dir.join("out put");
        fs::create_dir_all(&out_dir).unwrap();

        // H.264 / MP4 software path
        let out_mp4 = out_dir.join("final cut.mp4");
        let req = ExportRequest {
            job_id: "job-mp4".into(),
            output_path: out_mp4.to_string_lossy().to_string(),
            format: "mp4".into(),
            codec: "h264".into(),
            quality: Some("balanced".into()),
            crf: None,
            bitrate_kbps: None,
            preset: Some("veryfast".into()),
            hardware: Some("none".into()),
            audio_codec: Some("aac".into()),
            audio_bitrate_kbps: Some(192.0),
            project: project.clone(),
        };
        let res = run_export(None, req).expect("mp4 export succeeds");
        assert!(!res.cancelled);
        assert!(res.file_size > 20_000, "size {}", res.file_size);
        let info = probe(&out_mp4.to_string_lossy()).expect("probe mp4");
        assert_eq!(info.width, 1280);
        assert_eq!(info.height, 720);
        assert!(info.has_audio, "mp4 has audio");
        assert!(info.video_codec.contains("264"), "codec {}", info.video_codec);
        assert!(info.audio_codec.contains("aac"), "acodec {}", info.audio_codec);
        assert!((info.duration - 2.2).abs() < 0.25, "duration {}", info.duration);
        // part file must not remain
        let leftovers: Vec<_> = fs::read_dir(&out_dir)
            .unwrap()
            .flatten()
            .filter(|e| e.file_name().to_string_lossy().contains(".part."))
            .collect();
        assert!(leftovers.is_empty(), "part file left behind");

        // small WebM / VP9 short project, also exported at a lower resolution + different fps
        let mut small = project.clone();
        small.settings.width = 640;
        small.settings.height = 360;
        small.settings.fps = 24.0;
        for c in small.clips.iter_mut() {
            c.start = (c.start * 0.3).min(0.2);
            c.duration = 0.5;
            c.transition_in = None;
            c.transition_out = None;
        }
        let out_webm = out_dir.join("clip.webm");
        let req = ExportRequest {
            job_id: "job-webm".into(),
            output_path: out_webm.to_string_lossy().to_string(),
            format: "webm".into(),
            codec: "h264".into(),
            quality: Some("small".into()),
            crf: None,
            bitrate_kbps: None,
            preset: None,
            hardware: Some("none".into()),
            audio_codec: Some("aac".into()),
            audio_bitrate_kbps: Some(128.0),
            project: small.clone(),
        };
        let res = run_export(None, req).expect("webm export succeeds");
        assert!(res.file_size > 5_000, "size {}", res.file_size);
        let info = probe(&out_webm.to_string_lossy()).expect("probe webm");
        assert_eq!(info.width, 640);
        assert_eq!(info.height, 360);
        assert!(info.video_codec.contains("vp9"), "codec {}", info.video_codec);
        assert!(info.audio_codec.contains("opus"), "acodec {}", info.audio_codec);
        assert!(info.has_audio);

        // HEVC / MP4 software path
        let out_hevc = out_dir.join("hevc.mp4");
        let req = ExportRequest {
            job_id: "job-hevc".into(),
            output_path: out_hevc.to_string_lossy().to_string(),
            format: "mp4".into(),
            codec: "hevc".into(),
            quality: Some("small".into()),
            crf: None,
            bitrate_kbps: None,
            preset: Some("veryfast".into()),
            hardware: Some("none".into()),
            audio_codec: Some("mp3".into()),
            audio_bitrate_kbps: Some(160.0),
            project: small.clone(),
        };
        let res = run_export(None, req).expect("hevc export succeeds");
        assert!(res.file_size > 5_000, "size {}", res.file_size);
        let info = probe(&out_hevc.to_string_lossy()).expect("probe hevc");
        assert!(info.video_codec.contains("hevc") || info.video_codec.contains("265"), "codec {}", info.video_codec);
        assert!(info.audio_codec.contains("mp3"), "acodec {}", info.audio_codec);

        // A regular (non-hidden) part file should not exist, and all outputs should be present.
        assert!(out_mp4.is_file() && out_webm.is_file() && out_hevc.is_file());

        let _ = fs::remove_dir_all(&dir);
    }
}
