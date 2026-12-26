import type { Clip, Keyframe, MediaItem, Project, Track } from '../types';
import { clamp } from './utils';

export function sampleKeyframes(keyframes: Keyframe[] | undefined, localTime: number, fallback: number): number {
  if (!keyframes || keyframes.length === 0) return fallback;
  if (keyframes.length === 1 || localTime <= keyframes[0].time) return keyframes[0].value;
  const last = keyframes[keyframes.length - 1];
  if (localTime >= last.time) return last.value;
  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i];
    const b = keyframes[i + 1];
    if (localTime >= a.time && localTime <= b.time) {
      const span = b.time - a.time;
      if (span <= 1e-6) return b.value;
      let t = clamp((localTime - a.time) / span, 0, 1);
      if (a.easing !== 'linear') {
        t = t * t * (3 - 2 * t);
      }
      return a.value + (b.value - a.value) * t;
    }
  }
  return fallback;
}

export interface VisualState {
  clipId: string;
  trackId: string;
  kind: Clip['kind'];
  /** Outer wrapper box (project pixels, before CSS rotate/scale transform). */
  left: number;
  top: number;
  width: number;
  height: number;
  rotate: number;
  scale: number;
  /** Box for the inner media element relative to the wrapper (crop-aware). */
  inner: { left: number; top: number; width: number; height: number };
  /** Combined clip opacity incl. alpha fades + alpha transitions (0..1). */
  opacity: number;
  /** dipWhite simulation: white overlay strength 0..1 inside clip content. */
  white: number;
  /** CSS filter string approximating color adjustments + effects. */
  filter: string;
  /** Warm/cool tint overlay (temperature). */
  tempTint: { color: string; opacity: number } | null;
  /** Green/magenta tint overlay (tint). */
  tintTint: { color: string; opacity: number } | null;
  /** Vignette strength 0..1. */
  vignette: number;
  /** Film grain strength 0..1. */
  grain: number;
  /** Stabiliser for CSS filter ids. */
  filterId: string;
}

export function clipFade(v: number | undefined | null, dur: number): number {
  const x = Number(v);
  if (!Number.isFinite(x)) return 0;
  return clamp(x, 0, dur);
}

/** Opacity fades from clip fade in/out + alpha transitions, with the same collision scaling as export. */
export function visualOpacityAt(clip: Clip, dur: number, t: number): number {
  let aIn = clipFade(clip.fadeIn, dur);
  let aOut = clipFade(clip.fadeOut, dur);
  if (clip.transitionIn && clip.transitionIn.type !== 'dipWhite' && isAlphaLike(clip.transitionIn.type)) {
    const d = clipFade(clip.transitionIn.duration, dur);
    if (d > 0.005) aIn = Math.max(aIn, d);
  }
  if (clip.transitionOut && clip.transitionOut.type !== 'dipWhite' && isAlphaLike(clip.transitionOut.type)) {
    const d = clipFade(clip.transitionOut.duration, dur);
    if (d > 0.005) aOut = Math.max(aOut, d);
  }
  if (aIn + aOut > dur && aIn + aOut > 0) {
    const f = dur / (aIn + aOut);
    aIn *= f;
    aOut *= f;
  }
  let k = 1;
  if (aIn > 0.005) k *= clamp(t / aIn, 0, 1);
  if (aOut > 0.005) k *= clamp((dur - t) / aOut, 0, 1);
  const baseOp = Number.isFinite(clip.opacity) ? clamp(clip.opacity, 0, 1) : 1;
  const op = clamp(sampleKeyframes(clip.keyframes?.opacity, t, baseOp), 0, 1);
  return clamp(op * k, 0, 1);
}

function isAlphaLike(kind: string): boolean {
  return ['fade', 'crossDissolve', 'wipeLeft', 'wipeRight', 'zoom', 'blur', 'dipBlack'].includes(kind);
}

/** White overlay strength for dipWhite transitions. */
export function visualWhiteAt(clip: Clip, dur: number, t: number): number {
  let wIn = 0;
  let wOut = 0;
  if (clip.transitionIn && clip.transitionIn.type === 'dipWhite') {
    const d = clipFade(clip.transitionIn.duration, dur);
    if (d > 0.005) wIn = d;
  }
  if (clip.transitionOut && clip.transitionOut.type === 'dipWhite') {
    const d = clipFade(clip.transitionOut.duration, dur);
    if (d > 0.005) wOut = d;
  }
  let w = 0;
  if (wIn > 0.005) w = Math.max(w, 1 - clamp(t / wIn, 0, 1));
  if (wOut > 0.005) w = Math.max(w, 1 - clamp((dur - t) / wOut, 0, 1));
  return clamp(w, 0, 1);
}

/** Transition-driven dx/dy offsets in project pixels (slides/push). */
export function visualOffsetAt(clip: Clip, W: number, H: number, dur: number, t: number): { dx: number; dy: number } {
  let dx = 0;
  let dy = 0;
  const tin = clip.transitionIn;
  if (tin) {
    const d = clipFade(tin.duration, dur);
    if (d > 0.01) {
      const p = clamp(t / d, 0, 1);
      const q = 1 - p;
      if (tin.type === 'slideLeft') dx -= W * q;
      else if (tin.type === 'slideRight') dx += W * q;
      else if (tin.type === 'slideUp') dy += H * q;
      else if (tin.type === 'slideDown') dy -= H * q;
      else if (tin.type === 'push') dx += W * q;
    }
  }
  const tout = clip.transitionOut;
  if (tout) {
    const d = clipFade(tout.duration, dur);
    if (d > 0.01) {
      const p = clamp((t - (dur - d)) / d, 0, 1);
      if (tout.type === 'slideLeft') dx -= W * p;
      else if (tout.type === 'slideRight') dx += W * p;
      else if (tout.type === 'slideUp') dy -= H * p;
      else if (tout.type === 'slideDown') dy += H * p;
      else if (tout.type === 'push') dx -= W * p;
    }
  }
  return { dx, dy };
}

export interface FilterResult {
  filter: string;
  tempTint: { color: string; opacity: number } | null;
  tintTint: { color: string; opacity: number } | null;
  vignette: number;
  grain: number;
}

/** Approximate FFmpeg color adjustments + effect chain as CSS filters and overlay strengths. */
export function buildClipFilters(clip: Clip): FilterResult {
  const parts: string[] = [];
  const col = clip.color;

  const b = clamp(col.brightness / 100, -1, 1);
  const con = clamp(col.contrast / 100, -1, 1);
  const sat = clamp(col.saturation / 100, -1, 1);
  const gam = clamp(col.gamma / 100, -1, 1);
  const hue = clamp(col.hue, -180, 180);
  const vib = clamp(col.vibrance / 100, -1, 1);
  const exp = clamp(col.exposure / 100, -1, 1);
  const sh = clamp(col.shadows / 100, -1, 1);
  const hl = clamp(col.highlights / 100, -1, 1);
  const temp = clamp(col.temperature / 100, -1, 1);
  const tint = clamp(col.tint / 100, -1, 1);

  // --- Color adjustments (matching add_color_filters order) ---
  if (Math.abs(b) > 0.001 || Math.abs(con) > 0.001) {
    parts.push(`brightness(${clamp(1 + b * 0.5 + con * 0.12 + gam * 0.18 + sh * 0.1 + hl * 0.1, 0.05, 3).toFixed(3)})`);
  }
  if (Math.abs(vib) > 0.001) parts.push(`saturate(${clamp(1 + sat * 0.9 + vib * 0.5, 0, 3).toFixed(3)})`);
  else if (Math.abs(sat) > 0.001) parts.push(`saturate(${clamp(1 + sat * 0.9, 0, 3).toFixed(3)})`);
  // contrast is applied after brightness by FFmpeg eq (single filter: brightness then contrast)
  if (Math.abs(con) > 0.001) parts.push(`contrast(${clamp(1 + con * 0.8, 0.05, 3).toFixed(3)})`);
  if (Math.abs(hue) > 0.01) parts.push(`hue-rotate(${hue.toFixed(2)}deg)`);
  if (Math.abs(exp) > 0.001) {
    const stops = exp * 1.2;
    const factor = clamp(Math.pow(2, stops * 0.8), 0.25, 4);
    parts.push(`brightness(${factor.toFixed(3)})`);
  }
  void gam;

  const tempTint = Math.abs(temp) > 0.01
    ? temp > 0
      ? { color: 'rgb(255, 138, 48)', opacity: clamp(Math.abs(temp) * 0.4, 0, 0.45) }
      : { color: 'rgb(56, 140, 255)', opacity: clamp(Math.abs(temp) * 0.4, 0, 0.45) }
    : null;
  const tintTint = Math.abs(tint) > 0.01
    ? tint > 0
      ? { color: 'rgb(60, 220, 120)', opacity: clamp(Math.abs(tint) * 0.34, 0, 0.4) }
      : { color: 'rgb(230, 70, 200)', opacity: clamp(Math.abs(tint) * 0.34, 0, 0.4) }
    : null;

  // --- Effects in order ---
  let vignette = 0;
  let grain = 0;
  let glowCount = 0;
  for (const eff of clip.effects) {
    if (!eff.enabled) continue;
    const t = clamp(Number.isFinite(eff.intensity) ? eff.intensity : 50, 0, 100);
    switch (eff.type) {
      case 'blur': {
        const sigma = (t / 100) * 20;
        if (sigma > 0.05) parts.push(`blur(${(sigma * 0.75).toFixed(2)}px)`);
        break;
      }
      case 'sharpen': {
        // No CSS sharpen; approximate with a tiny contrast lift.
        if (t > 2) parts.push(`contrast(${(1 + (t / 100) * 0.12).toFixed(3)})`);
        break;
      }
      case 'vignette': {
        vignette = Math.max(vignette, clamp(t / 100, 0, 1));
        break;
      }
      case 'grain': {
        grain = Math.max(grain, clamp(t / 100, 0, 1));
        break;
      }
      case 'bw': {
        const amt = t / 100;
        if (amt > 0.005) parts.push(`grayscale(${amt.toFixed(3)})`);
        break;
      }
      case 'sepia': {
        const amt = t / 100;
        if (amt > 0.005) parts.push(`sepia(${amt.toFixed(3)})`);
        break;
      }
      case 'saturation': {
        const a = (t - 50) / 50;
        if (Math.abs(a) > 0.005) parts.push(`saturate(${clamp(1 + a * 0.8, 0, 3).toFixed(3)})`);
        break;
      }
      case 'contrast': {
        const a = (t - 50) / 50;
        if (Math.abs(a) > 0.005) parts.push(`contrast(${clamp(1 + a * 0.8, 0.05, 3).toFixed(3)})`);
        break;
      }
      case 'brightness': {
        const a = (t - 50) / 50;
        if (Math.abs(a) > 0.005) parts.push(`brightness(${clamp(1 + a * 0.45, 0.1, 3).toFixed(3)})`);
        break;
      }
      case 'hue': {
        const a = ((t - 50) / 50) * 90;
        if (Math.abs(a) > 0.05) parts.push(`hue-rotate(${a.toFixed(2)}deg)`);
        break;
      }
      case 'exposure': {
        const a = ((t - 50) / 50) * 1.2;
        if (Math.abs(a) > 0.005) parts.push(`brightness(${clamp(Math.pow(2, a * 0.8), 0.2, 4).toFixed(3)})`);
        break;
      }
      case 'glow': {
        const intensity = t / 100;
        glowCount += 1;
        if (intensity > 0.005) parts.push(`url(#${glowFilterId(clip.id, glowCount)})`);
        break;
      }
    }
  }

  return {
    filter: parts.join(' '),
    tempTint,
    tintTint,
    vignette,
    grain,
  };
}

export function glowFilterId(clipId: string, index: number): string {
  return `vc-g${clipId.replace(/[^a-zA-Z0-9_-]/g, '')}-${index}`;
}

/** SVG filter defs for every enabled glow effect across the project. */
export function glowFilterDefs(clips: Clip[]): string {
  let out = '';
  for (const c of clips) {
    if (c.kind !== 'video' && c.kind !== 'image' && c.kind !== 'text') continue;
    let n = 0;
    for (const e of c.effects) {
      if (!e.enabled || e.type !== 'glow') continue;
      n += 1;
      const intensity = clamp((Number.isFinite(e.intensity) ? e.intensity : 50) / 100, 0, 1);
      const sigma = 2 + intensity * 16;
      const opacity = 0.15 + intensity * 0.65;
      const id = glowFilterId(c.id, n);
      out += `<filter id="${id}" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="${sigma.toFixed(2)}" result="b"/><feComponentTransfer in="b" result="g"><feFuncR type="linear" slope="${opacity.toFixed(3)}"/><feFuncG type="linear" slope="${opacity.toFixed(3)}"/><feFuncB type="linear" slope="${opacity.toFixed(3)}"/><feFuncA type="linear" slope="${opacity.toFixed(3)}"/></feComponentTransfer><feBlend in="SourceGraphic" in2="g" mode="screen"/></filter>`;
    }
  }
  return out;
}

/** Approximate excitation gain for audio at local time t within dur (linear fades). */
export function audioGainAt(clip: Clip, trackVolume: number, t: number, dur: number): number {
  const baseVol = Number.isFinite(clip.volume) ? clamp(clip.volume, 0, 4) : 1;
  const clipVol = clamp(sampleKeyframes(clip.keyframes?.volume, t, baseVol), 0, 4);
  const vol = clipVol * (Number.isFinite(trackVolume) ? clamp(trackVolume, 0, 4) : 1);
  const fiRaw = clipFade(clip.audioFadeIn, dur);
  let foRaw = clipFade(clip.audioFadeOut, dur);
  foRaw = Math.min(foRaw, Math.max(0, dur - fiRaw));
  let k = 1;
  if (fiRaw > 0.005 && t < fiRaw) k *= clamp(t / fiRaw, 0, 1);
  if (foRaw > 0.005 && t > dur - foRaw) k *= clamp((dur - t) / foRaw, 0, 1);
  return Math.max(0, vol * k);
}

function cropFractions(clip: Clip): { l: number; r: number; t: number; b: number } {
  const l = clamp(Number.isFinite(clip.crop.left) ? clip.crop.left : 0, 0, 0.45);
  const r = clamp(Number.isFinite(clip.crop.right) ? clip.crop.right : 0, 0, 0.45);
  const t = clamp(Number.isFinite(clip.crop.top) ? clip.crop.top : 0, 0, 0.45);
  const b = clamp(Number.isFinite(clip.crop.bottom) ? clip.crop.bottom : 0, 0, 0.45);
  return { l, r, t, b };
}

function mediaDims(clip: Clip, project: Project): { w: number; h: number } | null {
  const media: MediaItem | undefined = project.media.find((m) => m.id === clip.mediaId);
  if (!media) return null;
  return { w: Math.max(2, media.width || project.settings.width), h: Math.max(2, media.height || project.settings.height) };
}

/**
 * Visual layout + style state for a clip at global `time`, or null when it isn't visible.
 * Mirrors export.rs: video/image fit inside W×H × scale, crop for video, text overlay full-frame PNG × scale.
 */
export function visualStateAt(clip: Clip, project: Project, time: number): VisualState | null {
  if (clip.kind !== 'video' && clip.kind !== 'image' && clip.kind !== 'text') return null;
  const start = clip.start;
  const dur = clip.duration;
  if (!(dur > 0)) return null;
  const end = start + dur;
  if (time < start - 0.0005 || time >= end - 0.0005) return null;
  const W = project.settings.width;
  const H = project.settings.height;
  const t = time - start;
  const baseScale = Number.isFinite(clip.transform.scale) ? clamp(clip.transform.scale, 0.02, 8) : 1;
  const baseRot = Number.isFinite(clip.transform.rotation) ? clip.transform.rotation : 0;
  const baseTx = Number.isFinite(clip.transform.x) ? clamp(clip.transform.x, -100000, 100000) : 0;
  const baseTy = Number.isFinite(clip.transform.y) ? clamp(clip.transform.y, -100000, 100000) : 0;
  const scaleRaw = clamp(sampleKeyframes(clip.keyframes?.scale, t, baseScale), 0.02, 8);
  const rot = sampleKeyframes(clip.keyframes?.rotation, t, baseRot);
  const tx = clamp(sampleKeyframes(clip.keyframes?.x, t, baseTx), -100000, 100000);
  const ty = clamp(sampleKeyframes(clip.keyframes?.y, t, baseTy), -100000, 100000);
  const off = visualOffsetAt(clip, W, H, dur, t);

  let bw = W;
  let bh = H;
  let inner = { left: 0, top: 0, width: W, height: H };

  if (clip.kind === 'video') {
    const dims = mediaDims(clip, project);
    if (!dims) return null;
    const { l, r, t: ct, b } = cropFractions(clip);
    const iw = dims.w;
    const ih = dims.h;
    const cw = Math.max(2, Math.round(iw * Math.max(0.05, 1 - l - r)));
    const ch = Math.max(2, Math.round(ih * Math.max(0.05, 1 - ct - b)));
    const k = Math.min(W / cw, H / ch) * scaleRaw;
    bw = Math.max(2, cw * k);
    bh = Math.max(2, ch * k);
    inner = {
      left: -((iw * l) / cw) * bw,
      top: -((ih * ct) / ch) * bh,
      width: (iw / cw) * bw,
      height: (ih / ch) * bh,
    };
  } else if (clip.kind === 'image') {
    const dims = mediaDims(clip, project);
    if (!dims) return null;
    const k = Math.min(W / dims.w, H / dims.h) * scaleRaw;
    bw = Math.max(2, dims.w * k);
    bh = Math.max(2, dims.h * k);
    inner = { left: 0, top: 0, width: bw, height: bh };
  } else {
    // text / shape / sticker overlays are full-frame PNGs rendered at project resolution
    bw = Math.max(2, W * scaleRaw);
    bh = Math.max(2, H * scaleRaw);
    inner = { left: 0, top: 0, width: bw, height: bh };
  }

  const filters = buildClipFilters(clip);
  return {
    clipId: clip.id,
    trackId: clip.trackId,
    kind: clip.kind,
    left: (W - bw) / 2 + tx + off.dx,
    top: (H - bh) / 2 + ty + off.dy,
    width: bw,
    height: bh,
    rotate: rot,
    scale: 1,
    inner,
    opacity: visualOpacityAt(clip, dur, t),
    white: visualWhiteAt(clip, dur, t),
    filter: filters.filter,
    tempTint: filters.tempTint,
    tintTint: filters.tintTint,
    vignette: filters.vignette,
    grain: filters.grain,
    filterId: clip.id,
  };
}

/** Visual clips in paint order (bottom first): reversed track order like export.rs, then by start time. */
export function visualPaintOrder(project: Project, time: number): { clip: Clip; track: Track; state: VisualState }[] {
  const tracks = project.tracks;
  const out: { clip: Clip; track: Track; state: VisualState }[] = [];
  for (let i = tracks.length - 1; i >= 0; i--) {
    const track = tracks[i];
    if (track.hidden) continue;
    const clips = project.clips
      .filter((c) => c.trackId === track.id && c.start <= time + 0.0005 && c.start + c.duration > time + 0.0005)
      .sort((a, b) => a.start - b.start);
    for (const clip of clips) {
      const state = visualStateAt(clip, project, time);
      if (state) out.push({ clip, track, state });
    }
  }
  return out;
}
