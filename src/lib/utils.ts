import { RESOLUTION_SHORT, newId } from '../constants';
import type { ExportFps, ExportResolution, MediaItem, MediaKind, Project } from '../types';

export function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

export function round(v: number, digits = 2): number {
  const p = 10 ** digits;
  return Math.round(v * p) / p;
}

export function uid(): string {
  return newId();
}

export function isEven(n: number): number {
  const r = Math.round(n);
  return r % 2 === 0 ? r : r + 1;
}

export function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

/** HH:MM:SS:FF timecode, frame-accurate */
export function formatTimecode(seconds: number, fps = 30): string {
  const total = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const f = fps > 0 ? fps : 30;
  const whole = Math.floor(total + 1e-6);
  let frames = Math.floor((total - whole) * f + 1e-6);
  if (frames >= Math.round(f) && Math.abs(f - Math.round(f)) < 0.001) frames = Math.round(f) - 1;
  if (frames < 0) frames = 0;
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = whole % 60;
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}:${pad2(frames)}`;
}

/** Compact duration like 0:04 or 1:02:03 */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${pad2(m)}:${pad2(s)}`;
  return `${m}:${pad2(s)}`;
}

export function formatSeconds(s: number): string {
  const v = Number.isFinite(s) ? s : 0;
  if (Math.abs(v - Math.round(v)) < 0.005) return `${Math.round(v)}s`;
  return `${v.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}s`;
}

export function formatBytes(bytes: number): string {
  const b = Math.max(0, Number(bytes) || 0);
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function timeAgo(ts: number | undefined | null): string {
  if (!ts) return '';
  const diff = Date.now() - ts;
  if (diff < 45_000) return 'just now';
  if (diff < 3600_000) return `${Math.round(diff / 60_000)} min ago`;
  if (diff < 86_400_000) return `${Math.round(diff / 3600_000)} h ago`;
  if (diff < 7 * 86_400_000) return `${Math.round(diff / 86_400_000)} d ago`;
  return new Date(ts).toLocaleDateString();
}

export function formatDateTime(ts: number | undefined | null): string {
  if (!ts) return '';
  const d = new Date(ts);
  return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

export function basename(p: string): string {
  const parts = p.split(/[\\/]/);
  return parts[parts.length - 1] || p;
}

export function basenameNoExt(p: string): string {
  const b = basename(p);
  const i = b.lastIndexOf('.');
  return i > 0 ? b.slice(0, i) : b;
}

export function dirname(p: string): string {
  const i = Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/'));
  return i > 0 ? p.slice(0, i) : '';
}

export function joinPath(dir: string, name: string): string {
  if (!dir) return name;
  const sep = dir.includes('\\') ? '\\' : '/';
  return dir.replace(/[\\/]+$/, '') + sep + name;
}

export function sanitizeFileName(name: string): string {
  const cleaned = name
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '');
  return cleaned || 'Untitled';
}

export function projectDuration(project: Project | null | undefined): number {
  if (!project) return 0;
  let d = 0;
  for (const c of project.clips) {
    const e = c.start + c.duration;
    if (e > d) d = e;
  }
  return d;
}

export function clipEnd(c: { start: number; duration: number }): number {
  return c.start + c.duration;
}

export function mediaLabel(kind: MediaKind): string {
  return kind === 'video' ? 'Video' : kind === 'audio' ? 'Audio' : 'Image';
}

/** Snap time `t` to nearby interesting points. Returns the snapped value. */
export function snapTime(t: number, targets: number[], pxPerSec: number, enabled: boolean, thresholdPx = 8, ignore?: Set<number>): { time: number; snapped: boolean } {
  if (!enabled) return { time: t, snapped: false };
  const threshold = thresholdPx / Math.max(pxPerSec, 1);
  let best = t;
  let bestDist = threshold;
  let snapped = false;
  for (const target of targets) {
    if (ignore && ignore.has(target)) continue;
    const d = Math.abs(target - t);
    if (d <= bestDist) {
      bestDist = d;
      best = target;
      snapped = true;
    }
  }
  return { time: best, snapped };
}

export function pickTrackName(tracks: { name: string; kind: string }[], kind: string): string {
  const base = kind === 'video' ? 'Video' : kind === 'audio' ? 'Audio' : kind === 'text' ? 'Text' : 'Overlay';
  const used = new Set(tracks.map((t) => t.name.toLowerCase()));
  if (!used.has(base.toLowerCase())) return base;
  let n = 2;
  while (used.has(`${base} ${n}`.toLowerCase())) n += 1;
  return `${base} ${n}`;
}

/* ----------------------------- Export math ----------------------------- */

export function calcExportDimensions(project: Project, resolution: ExportResolution): { width: number; height: number } {
  const sw = project.settings.width;
  const sh = project.settings.height;
  const target = RESOLUTION_SHORT[resolution] || 0;
  if (!target) return { width: isEven(sw), height: isEven(sh) };
  const landscape = sw >= sh;
  const long = isEven(target * (Math.max(sw, sh) / Math.min(sw, sh)));
  const short = isEven(target);
  return landscape ? { width: long, height: short } : { width: short, height: long };
}

export function calcExportFps(project: Project, fps: ExportFps): number {
  if (fps === 'source') return project.settings.fps || 30;
  const n = Number(fps);
  return Number.isFinite(n) && n > 0 ? n : 30;
}

export function estimateExportSizeMB(project: Project, settings: { resolution: ExportResolution; bitrateKbps?: number; quality?: string; format?: string }, dur: number, crf = 18): number {
  const { width, height } = calcExportDimensions(project, settings.resolution);
  const pixels = width * height;
  // rough bits-per-pixel heuristics by quality (crf) for h264; hevc/vp9 ~ 0.65x
  const bpp = crf <= 16 ? 0.16 : crf <= 18 ? 0.115 : crf <= 19 ? 0.1 : crf <= 21 ? 0.075 : 0.045;
  let vKbps = (pixels * bpp * 30) / 1000;
  if (settings.format === 'webm') vKbps *= 0.9;
  const aKbps = 192;
  return ((vKbps + aKbps) * dur) / 8 / 1024;
}

/* ----------------------------- Colors ----------------------------- */

export function hexToRgb(hex: string): [number, number, number] {
  let h = (hex || '').trim().replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (h.length < 6) return [255, 255, 255];
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return [255, 255, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function hexToRgba(hex: string, alpha = 1): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${clamp(alpha, 0, 1)})`;
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/* ----------------------------- Shortcuts ----------------------------- */

export function normalizeCombo(combo: string): string {
  const parts = combo.split('+').map((p) => p.trim()).filter(Boolean);
  const mods: string[] = [];
  let key = '';
  for (const p of parts) {
    const low = p.toLowerCase();
    if (low === 'ctrl' || low === 'control' || low === 'cmd' || low === 'meta') mods.push('Ctrl');
    else if (low === 'shift') mods.push('Shift');
    else if (low === 'alt' || low === 'option') mods.push('Alt');
    else key = p;
  }
  const order = ['Ctrl', 'Alt', 'Shift'];
  const uniq = order.filter((m) => mods.includes(m));
  const k = key.length === 1 ? key.toUpperCase() : key;
  return [...uniq, k].filter(Boolean).join('+');
}

export function comboFromEvent(e: KeyboardEvent, opts?: { allowBareModifier?: boolean }): string | null {
  const k = e.key;
  if (k === 'Control' || k === 'Shift' || k === 'Alt' || k === 'Meta') return null;
  let key = '';
  if (e.code === 'Space' || k === ' ') key = 'Space';
  else if (k === '+' || k === '=') key = '=';
  else if (k === '-' || k === '_') key = '-';
  else if (k === 'Escape') key = 'Escape';
  else if (k === 'Delete') key = 'Delete';
  else if (k === 'Backspace') key = 'Backspace';
  else if (k === 'Enter') key = 'Enter';
  else if (k === 'Tab') key = 'Tab';
  else if (k.startsWith('Arrow')) key = k;
  else if (k.length === 1) key = k.toUpperCase();
  else if (/^F\d{1,2}$/.test(k)) key = k;
  else return null;
  const mods: string[] = [];
  if (e.ctrlKey || e.metaKey) mods.push('Ctrl');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  if (!opts?.allowBareModifier && mods.length === 0 && (key === 'Escape' || /^F\d/.test(key))) return key;
  return [...mods, key].join('+');
}

export function formatCombo(combo: string | undefined): string {
  if (!combo) return 'Not set';
  return normalizeCombo(combo)
    .split('+')
    .map((p) => (p === 'Ctrl' ? 'Ctrl' : p === 'Alt' ? 'Alt' : p === 'Shift' ? 'Shift' : p === 'Space' ? 'Space' : p.length === 1 ? p.toUpperCase() : p))
    .join(' + ');
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return false;
}

/** Pseudo-random but stable hash for colors from a string id */
export function hashHue(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h) % 360;
}
