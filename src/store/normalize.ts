import {
  AUDIO_BITRATE_OPTIONS,
  BG_SWATCHES,
  COLOR_DEFAULTS,
  COLOR_SLIDERS,
  DEFAULT_APP_SETTINGS,
  DEFAULT_EXPORT_SETTINGS,
  DEFAULT_SHORTCUTS,
  PRESET_OPTIONS,
  TRACK_DEFAULT_HEIGHT,
  createClipDefaults,
  makeDefaultExportSettings,
  makeShapeData,
} from '../constants';
import type {
  AppSettings,
  AudioCodec,
  AutosaveItem,
  Clip,
  ClipKind,
  ColorAdj,
  Crop,
  EffectInst,
  EffectType,
  ExportCodec,
  ExportFps,
  ExportFormat,
  ExportQuality,
  ExportResolution,
  ExportSettings,
  HardwarePref,
  MediaItem,
  MediaKind,
  OverlayKind,
  Project,
  RecentItem,
  ShapeData,
  ShapeType,
  TextStyleData,
  Track,
  TrackKind,
  Transform,
  TransitionInst,
  TransitionType,
} from '../types';
import {
  clamp,
  hexToRgb,
  isEven,
  normalizeCombo,
  round,
  sanitizeFileName,
  uid,
} from '../lib/utils';

const asObject = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);

const finite = (v: unknown, fallback: number): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
};

const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);

const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : fallback;

export function isHexColor(v: unknown): v is string {
  return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim());
}

function hexOr(v: unknown, fallback: string): string {
  if (isHexColor(v)) return v.trim().toUpperCase();
  return fallback;
}

const MEDIA_KINDS: MediaKind[] = ['video', 'audio', 'image'];
const TRACK_KINDS: TrackKind[] = ['video', 'audio', 'text', 'overlay'];
const CLIP_KINDS: ClipKind[] = ['video', 'image', 'audio', 'text'];
const OVERLAY_KINDS: OverlayKind[] = ['text', 'shape', 'sticker'];

const EFFECT_TYPES: EffectType[] = [
  'blur',
  'sharpen',
  'vignette',
  'grain',
  'bw',
  'sepia',
  'saturation',
  'contrast',
  'brightness',
  'hue',
  'exposure',
  'glow',
];

const TRANSITION_TYPES: TransitionType[] = [
  'fade',
  'crossDissolve',
  'wipeLeft',
  'wipeRight',
  'slideLeft',
  'slideRight',
  'slideUp',
  'slideDown',
  'zoom',
  'push',
  'blur',
  'dipBlack',
  'dipWhite',
];

const SHAPE_TYPES: ShapeType[] = [
  'rectangle',
  'roundedRect',
  'circle',
  'triangle',
  'star',
  'heart',
  'diamond',
  'arrowRight',
  'arrowLeft',
  'speechBubble',
  'pill',
  'ring',
  'line',
  'check',
  'play',
  'cross',
  'badge',
  'emoji',
];

export function normalizeColor(raw: unknown): ColorAdj {
  const o = asObject(raw);
  const out = { ...COLOR_DEFAULTS };
  for (const def of COLOR_SLIDERS) {
    const f = finite(o[def.key], def.min <= 0 ? 0 : 0);
    out[def.key] = clamp(f, def.min, def.max);
  }
  return out;
}

export function normalizeTextData(raw: unknown): TextStyleData {
  const o = asObject(raw);
  const bg = asObject(o.background);
  const outline = asObject(o.outline);
  const shadow = asObject(o.shadow);
  const accent = asObject(o.accent);
  return {
    text: str(o.text, 'Your text here').slice(0, 4000),
    fontFamily: str(o.fontFamily, 'Segoe UI') || 'Segoe UI',
    fontSize: clamp(finite(o.fontSize, 56), 8, 600),
    fontWeight: clamp(Math.round(finite(o.fontWeight, 700) / 100) * 100, 100, 900),
    italic: bool(o.italic, false),
    color: hexOr(o.color, '#FFFFFF'),
    align: oneOf(o.align, ['left', 'center', 'right'] as const, 'center'),
    lineHeight: clamp(finite(o.lineHeight, 1.25), 0.8, 3),
    letterSpacing: clamp(finite(o.letterSpacing, 0), -20, 80),
    uppercase: bool(o.uppercase, false),
    background: {
      enabled: bool(bg.enabled, false),
      color: hexOr(bg.color, '#0B0F1A'),
      opacity: clamp(finite(bg.opacity, 0.72), 0, 1),
      paddingX: clamp(finite(bg.paddingX, 30), 0, 300),
      paddingY: clamp(finite(bg.paddingY, 14), 0, 300),
      radius: clamp(finite(bg.radius, 14), 0, 300),
    },
    outline: {
      enabled: bool(outline.enabled, false),
      color: hexOr(outline.color, '#000000'),
      width: clamp(finite(outline.width, 6), 0, 80),
    },
    shadow: {
      enabled: bool(shadow.enabled, true),
      color: hexOr(shadow.color, '#000000'),
      blur: clamp(finite(shadow.blur, 18), 0, 120),
      offsetX: clamp(finite(shadow.offsetX, 0), -100, 100),
      offsetY: clamp(finite(shadow.offsetY, 6), -100, 100),
    },
    accent: {
      enabled: bool(accent.enabled, false),
      color: hexOr(accent.color, '#7C6CFF'),
      width: clamp(finite(accent.width, 10), 1, 80),
    },
  };
}

export function normalizeShapeData(raw: unknown): ShapeData {
  const o = asObject(raw);
  const shape = oneOf(o.shape, SHAPE_TYPES, 'roundedRect');
  const base = makeShapeData(shape);
  const widthFrac = clamp(finite(o.widthFrac, base.widthFrac), 0.02, 2);
  const aspect = clamp(finite(o.aspect, base.aspect), 0.1, 20);
  return {
    shape,
    fill: hexOr(o.fill, base.fill),
    fillOpacity: clamp(finite(o.fillOpacity, base.fillOpacity), 0, 1),
    stroke: hexOr(o.stroke, base.stroke),
    strokeWidth: clamp(finite(o.strokeWidth, base.strokeWidth), 0, 80),
    widthFrac,
    aspect,
    cornerRadius: clamp(finite(o.cornerRadius, base.cornerRadius), 0, 400),
    shadow: bool(o.shadow, base.shadow),
    ...(shape === 'emoji' ? { emoji: str(o.emoji, base.emoji || '⭐').slice(0, 16) || '⭐' } : {}),
    ...(shape === 'badge' ? { label: str(o.label, 'NEW').slice(0, 60) || 'NEW', fg: hexOr(o.fg, '#FFFFFF') } : {}),
  };
}

export function normalizeTransform(raw: unknown): Transform {
  const o = asObject(raw);
  return {
    x: clamp(finite(o.x, 0), -100000, 100000),
    y: clamp(finite(o.y, 0), -100000, 100000),
    scale: clamp(finite(o.scale, 1), 0.02, 8),
    rotation: clamp(finite(o.rotation, 0), -36000, 36000),
  };
}

export function normalizeCrop(raw: unknown): Crop {
  const o = asObject(raw);
  const l = clamp(finite(o.left, 0), 0, 0.45);
  const r = clamp(finite(o.right, 0), 0, 0.45);
  const t = clamp(finite(o.top, 0), 0, 0.45);
  const b = clamp(finite(o.bottom, 0), 0, 0.45);
  if (l + r > 0.9) return { left: 0.45, right: 0.45, top: t, bottom: b };
  if (t + b > 0.9) return { left: l, right: r, top: 0.45, bottom: 0.45 };
  return { left: l, right: r, top: t, bottom: b };
}

function normalizeEffects(raw: unknown): EffectInst[] {
  const out: EffectInst[] = [];
  const seen = new Set<string>();
  for (const item of asArray(raw)) {
    if (out.length >= 16) break;
    const o = asObject(item);
    const type = oneOf(o.type, EFFECT_TYPES, null as unknown as EffectType);
    if (!type) continue;
    const id = str(o.id, '') || uid();
    const key = `${type}:${id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id,
      type,
      intensity: clamp(finite(o.intensity, 50), 0, 100),
      enabled: bool(o.enabled, true),
    });
  }
  return out;
}

function normalizeTransition(raw: unknown): TransitionInst | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = asObject(raw);
  const type = oneOf(o.type, TRANSITION_TYPES, null as unknown as TransitionType);
  if (!type) return null;
  return { type, duration: clamp(finite(o.duration, 0.5), 0.05, 10) };
}

export function normalizeClip(raw: unknown, fallbackTrackId: string): Clip {
  const o = asObject(raw);
  const kind = oneOf(o.kind, CLIP_KINDS, 'image');
  const base = createClipDefaults(kind);
  const duration = clamp(finite(o.duration, kind === 'text' ? 4 : 5), 0.02, 86400);
  const mediaIdRaw = o.mediaId;
  const mediaId = typeof mediaIdRaw === 'string' && mediaIdRaw.trim() ? mediaIdRaw : null;
  const overlayKindRaw = o.overlayKind;
  const overlayKind =
    typeof overlayKindRaw === 'string' && (OVERLAY_KINDS as string[]).includes(overlayKindRaw)
      ? (overlayKindRaw as OverlayKind)
      : o.textData
        ? 'text'
        : o.shapeData
          ? 'shape'
          : undefined;
  const clip: Clip = {
    id: str(o.id, '') || uid(),
    trackId: str(o.trackId, '') || fallbackTrackId,
    kind,
    mediaId,
    name: str(o.name, '').trim() || (kind === 'text' ? 'Text' : kind === 'audio' ? 'Audio Clip' : kind === 'image' ? 'Image Clip' : 'Video Clip'),
    start: clamp(finite(o.start, 0), 0, 86400 * 2),
    duration,
    inPoint: clamp(finite(o.inPoint, 0), 0, 86400 * 2),
    speed: clamp(finite(o.speed, 1), 0.1, 8),
    opacity: clamp(finite(o.opacity, 1), 0, 1),
    volume: clamp(finite(o.volume, 1), 0, 4),
    fadeIn: clamp(finite(o.fadeIn, 0), 0, duration),
    fadeOut: clamp(finite(o.fadeOut, 0), 0, duration),
    audioFadeIn: clamp(finite(o.audioFadeIn, 0), 0, duration),
    audioFadeOut: clamp(finite(o.audioFadeOut, 0), 0, duration),
    muted: bool(o.muted, false),
    transform: normalizeTransform(o.transform),
    crop: normalizeCrop(o.crop),
    color: normalizeColor(o.color ?? base.color),
    effects: normalizeEffects(o.effects),
    transitionIn: normalizeTransition(o.transitionIn),
    transitionOut: normalizeTransition(o.transitionOut),
    textOverlayPath: typeof o.textOverlayPath === 'string' && o.textOverlayPath ? o.textOverlayPath : null,
  };
  if (overlayKind) clip.overlayKind = overlayKind;
  if (o.textData && typeof o.textData === 'object') {
    clip.textData = normalizeTextData(o.textData);
    if (!clip.overlayKind) clip.overlayKind = 'text';
  }
  if (o.shapeData && typeof o.shapeData === 'object') {
    clip.shapeData = normalizeShapeData(o.shapeData);
    if (!clip.overlayKind) clip.overlayKind = 'shape';
  }
  if (clip.kind === 'text' && !clip.overlayKind) clip.overlayKind = 'text';
  if (clip.kind !== 'text') {
    // media clips never carry generated overlay markers
    delete clip.textData;
    delete clip.shapeData;
    delete clip.overlayKind;
    clip.textOverlayPath = null;
  }
  if (o.keyframes && typeof o.keyframes === 'object') {
    const rawKf = asObject(o.keyframes);
    const props = ['opacity', 'x', 'y', 'scale', 'rotation', 'volume'] as const;
    const outKf: NonNullable<Clip['keyframes']> = {};
    let anyKf = false;
    for (const p of props) {
      const arr = asArray(rawKf[p])
        .map((k) => {
          const ko = asObject(k);
          const t = finite(ko.time, -1);
          const v = finite(ko.value, NaN);
          if (t < 0 || !Number.isFinite(v)) return null;
          return {
            id: str(ko.id, '').trim() || uid(),
            time: round(clamp(t, 0, duration), 4),
            value: round(v, 4),
            easing: ko.easing === 'linear' ? ('linear' as const) : ('easeInOut' as const),
          };
        })
        .filter((k): k is NonNullable<typeof k> => k !== null)
        .sort((a, b) => a.time - b.time);
      if (arr.length > 0) {
        outKf[p] = arr;
        anyKf = true;
      }
    }
    if (anyKf) clip.keyframes = outKf;
  }
  return clip;
}

function normalizeTrack(raw: unknown, index: number): Track {
  const o = asObject(raw);
  const kind = oneOf(o.kind, TRACK_KINDS, 'video');
  return {
    id: str(o.id, '') || `track-${index}-${uid()}`,
    kind,
    name: str(o.name, '').trim().slice(0, 80) || `Track ${index + 1}`,
    locked: bool(o.locked, false),
    hidden: bool(o.hidden, false),
    muted: bool(o.muted, false),
    solo: bool(o.solo, false),
    volume: clamp(finite(o.volume, 1), 0, 4),
    height: clamp(
      Math.round(finite(o.height, TRACK_DEFAULT_HEIGHT[kind])),
      40,
      160
    ),
  };
}

function inferMediaKind(o: Record<string, unknown>, fallback: MediaKind): MediaKind {
  if (typeof o.kind === 'string' && (MEDIA_KINDS as string[]).includes(o.kind)) return o.kind as MediaKind;
  const path = str(o.path).toLowerCase();
  if (/\.(mp3|wav|m4a|aac|flac|ogg|opus|wma|aiff)(\?|$)/.test(path)) return 'audio';
  if (/\.(png|jpe?g|webp|bmp|gif|tiff?)(\?|$)/.test(path)) return 'image';
  if (o.hasVideo === true) return 'video';
  if (o.hasAudio === true) return 'audio';
  return fallback;
}

export function normalizeMedia(raw: unknown, index = 0): MediaItem | null {
  const o = asObject(raw);
  const path = str(o.path, '').trim();
  if (!path) return null;
  const kind = inferMediaKind(o, 'video');
  const name = str(o.name, '').trim() || path.split(/[\\/]/).pop() || `Media ${index + 1}`;
  const durationRaw = finite(o.duration, 0);
  const duration = kind === 'image' ? Math.max(durationRaw, 0) : clamp(durationRaw, 0, 86400 * 4);
  const width = clamp(Math.round(finite(o.width, 0)), 0, 100000);
  const height = clamp(Math.round(finite(o.height, 0)), 0, 100000);
  return {
    id: str(o.id, '') || uid(),
    path,
    name,
    kind,
    duration,
    width,
    height,
    fps: clamp(finite(o.fps, 0), 0, 1000),
    videoCodec: str(o.videoCodec, ''),
    audioCodec: str(o.audioCodec, ''),
    container: str(o.container, ''),
    hasAudio: bool(o.hasAudio, kind === 'audio'),
    hasVideo: bool(o.hasVideo, kind !== 'audio' && kind !== 'image'),
    fileSize: Math.max(0, finite(o.fileSize, 0)),
    bitrate: Math.max(0, finite(o.bitrate, 0)),
    sampleRate: Math.max(0, finite(o.sampleRate, 0)),
    channels: Math.max(0, finite(o.channels, 0)),
    webPlayable: bool(o.webPlayable, false),
    rotation: clamp(finite(o.rotation, 0), -360, 360),
    proxyPath: typeof o.proxyPath === 'string' && o.proxyPath.trim() ? o.proxyPath : null,
    missing: bool(o.missing, false),
  };
}

export function normalizeSettings(raw: unknown): AppSettings {
  const o = asObject(raw);
  const shortcuts: Record<string, string> = {};
  const rawSc = asObject(o.shortcuts);
  for (const [id, def] of Object.entries(DEFAULT_SHORTCUTS)) {
    const v = rawSc[id];
    shortcuts[id] = typeof v === 'string' && v.trim() ? normalizeCombo(v) : def;
  }
  const last = asObject(o.lastNewProject);
  const auto = finite(o.autosaveIntervalSec, DEFAULT_APP_SETTINGS.autosaveIntervalSec);
  const out: AppSettings = {
    theme: oneOf(o.theme, ['dark', 'light'] as const, 'dark'),
    uiScale: clamp(finite(o.uiScale, 1), 0.5, 2),
    previewQuality: oneOf(o.previewQuality, ['auto', 'full', 'proxy'] as const, 'auto'),
    proxyMode: oneOf(o.proxyMode, ['auto', 'always', 'off'] as const, 'auto'),
    autosaveIntervalSec: clamp(Math.round(auto), 0, 3600),
    defaultExportDir: str(o.defaultExportDir, '').trim(),
    defaultProjectDir: str(o.defaultProjectDir, '').trim(),
    hardwareEncoding: bool(o.hardwareEncoding, true),
    shortcuts,
    showWelcome: bool(o.showWelcome, true),
    confirmDelete: bool(o.confirmDelete, false),
    revealAfterExport: bool(o.revealAfterExport, false),
  };
  if (Object.keys(last).length) {
    out.lastNewProject = {
      width: clamp(isEven(finite(last.width, 1280)), 64, 7680),
      height: clamp(isEven(finite(last.height, 720)), 64, 7680),
      fps: clamp(round(finite(last.fps, 30), 3), 1, 240),
    };
  }
  return out;
}

export function normalizeExportSettings(raw: unknown): ExportSettings {
  const o = asObject(raw);
  let format = oneOf(o.format, ['mp4', 'mov', 'webm'] as const, 'mp4') as ExportFormat;
  let codec = oneOf(o.codec, ['h264', 'hevc', 'vp9'] as const, 'h264') as ExportCodec;
  if (format === 'webm') codec = 'vp9';
  else if (codec === 'vp9') codec = 'h264';
  const resolution = oneOf(
    o.resolution,
    ['source', '480p', '720p', '1080p', '1440p', '4k'] as const,
    'source'
  ) as ExportResolution;
  const fps = oneOf(
    typeof o.fps === 'number' ? String(o.fps) : o.fps,
    ['source', '24', '25', '30', '50', '60'] as const,
    'source'
  ) as ExportFps;
  const quality = oneOf(o.quality, ['best', 'high', 'balanced', 'small'] as const, 'high') as ExportQuality;
  const presets = PRESET_OPTIONS.map((p) => p.value);
  const preset = oneOf(o.preset, presets, 'medium');
  const hardware = oneOf(o.hardware, ['auto', 'nvenc', 'qsv', 'amf', 'none'] as const, 'auto') as HardwarePref;
  let audioCodec = oneOf(o.audioCodec, ['aac', 'mp3', 'opus'] as const, 'aac') as AudioCodec;
  if (format === 'webm') audioCodec = 'opus';
  else if (audioCodec === 'opus') audioCodec = 'aac';
  const bitrateRaw = finite(o.bitrateKbps, DEFAULT_EXPORT_SETTINGS.bitrateKbps);
  const audioBr = finite(o.audioBitrateKbps, DEFAULT_EXPORT_SETTINGS.audioBitrateKbps);
  const audioAllowed = AUDIO_BITRATE_OPTIONS as readonly number[];
  return {
    format,
    codec,
    resolution,
    fps,
    quality,
    rateControl: oneOf(o.rateControl, ['quality', 'bitrate'] as const, 'quality'),
    bitrateKbps: clamp(Math.round(bitrateRaw), 64, 200000),
    crf: clamp(Math.round(finite(o.crf, DEFAULT_EXPORT_SETTINGS.crf)), 0, 51),
    preset,
    hardware,
    audioCodec,
    audioBitrateKbps: audioAllowed.includes(Math.round(audioBr)) ? Math.round(audioBr) : 192,
    fileName: str(o.fileName, '').trim().slice(0, 160),
  };
}

function uniqueId(id: string, seen: Set<string>): string {
  let next = id.trim() || uid();
  if (seen.has(next)) next = uid();
  seen.add(next);
  return next;
}

export function normalizeProject(raw: unknown): Project {
  const o = asObject(raw);
  const now = Date.now();
  const st = asObject(o.settings);
  const width = clamp(isEven(finite(st.width, 1280)), 64, 7680);
  const height = clamp(isEven(finite(st.height, 720)), 64, 7680);
  const fps = clamp(round(finite(st.fps, 30), 3), 1, 240);

  const tracks: Track[] = [];
  const trackIds = new Set<string>();
  asArray(o.tracks).forEach((item, i) => {
    const t = normalizeTrack(item, i);
    t.id = uniqueId(t.id, trackIds);
    tracks.push(t);
  });

  // Ensure every clip can live on a track that exists.
  let defaults: Track[] | null = null;
  const ensureTracks = () => {
    if (defaults) return defaults;
    defaults = [];
    for (const kind of TRACK_KINDS) {
      const t = normalizeTrack(
        {
          id: `track-${kind}`,
          kind,
          name: kind[0].toUpperCase() + kind.slice(1),
          height: TRACK_DEFAULT_HEIGHT[kind],
        },
        tracks.length + defaults.length
      );
      t.id = uniqueId(t.id, trackIds);
      defaults.push(t);
    }
    return defaults;
  };

  const clips: Clip[] = [];
  const clipIds = new Set<string>();
  for (const item of asArray(o.clips)) {
    const rawClip = asObject(item);
    const requestedTrack = str(rawClip.trackId, '');
    let track = tracks.find((t) => t.id === requestedTrack);
    if (!track) {
      const kindHint = str(rawClip.kind, '');
      const wantKind: TrackKind =
        kindHint === 'audio' ? 'audio' : kindHint === 'text' ? 'text' : kindHint === 'image' || kindHint === 'video' ? 'video' : 'video';
      track = tracks.find((t) => t.kind === wantKind);
      if (!track) {
        const added = ensureTracks().find((t) => t.kind === wantKind)!;
        tracks.push(added);
        track = added;
      }
    }
    const c = normalizeClip(item, track.id);
    c.trackId = track.id;
    c.id = uniqueId(c.id, clipIds);
    clips.push(c);
  }

  const media: MediaItem[] = [];
  const mediaIds = new Set<string>();
  asArray(o.media).forEach((item, i) => {
    const m = normalizeMedia(item, i);
    if (!m) return;
    m.id = uniqueId(m.id, mediaIds);
    media.push(m);
  });

  const savedAtRaw = finite(o.savedAt, 0);
  const project: Project = {
    version: 1,
    id: str(o.id, '').trim() || uid(),
    name: str(o.name, '').trim().slice(0, 200) || 'Untitled Project',
    createdAt: finite(o.createdAt, now),
    updatedAt: finite(o.updatedAt, now),
    settings: {
      width,
      height,
      fps,
      background: hexOr(st.background, BG_SWATCHES[0]),
    },
    tracks,
    clips,
    media,
    markers: asArray(o.markers)
      .map((item) => {
        const m = asObject(item);
        const time = finite(m.time, -1);
        if (time < 0) return null;
        return {
          id: str(m.id, '').trim() || uid(),
          time: round(clamp(time, 0, 86400 * 2), 3),
          label: str(m.label, '').trim().slice(0, 60) || 'Marker',
          color: hexOr(m.color, '#7C6CFF'),
        };
      })
      .filter((m): m is NonNullable<typeof m> => m !== null),
    exportSettings: normalizeExportSettings(o.exportSettings ?? makeDefaultExportSettings()),
  };
  if (savedAtRaw > 0) project.savedAt = savedAtRaw;
  if (typeof o.savedPath === 'string' && o.savedPath.trim()) project.savedPath = o.savedPath;
  if (Object.prototype.hasOwnProperty.call(o, 'previousPaths') && Array.isArray(o.previousPaths)) {
    // Preserve unknown-but-harmless metadata across saves.
    (project as unknown as Record<string, unknown>).previousPaths = o.previousPaths;
  }
  return project;
}

export function normalizeRecent(raw: unknown): RecentItem | null {
  if (Array.isArray(raw)) {
    const [path, name, savedAt, updatedAt, clipCount, duration, width, height, fps, poster, missing] = raw;
    if (typeof path !== 'string' || !path.trim()) return null;
    const item: RecentItem = { path, name: str(name, basenameOf(path)) };
    if (typeof savedAt === 'number') item.savedAt = savedAt;
    if (typeof updatedAt === 'number') item.updatedAt = updatedAt;
    if (typeof clipCount === 'number') item.clipCount = clipCount;
    if (typeof duration === 'number') item.duration = duration;
    if (typeof width === 'number') item.width = width;
    if (typeof height === 'number') item.height = height;
    if (typeof fps === 'number') item.fps = fps;
    if (typeof poster === 'string') item.poster = poster;
    if (typeof missing === 'boolean') item.missing = missing;
    return item;
  }
  const o = asObject(raw);
  const path = str(o.path, '').trim();
  if (!path) return null;
  const item: RecentItem = { path, name: str(o.name, basenameOf(path)) };
  if (typeof o.savedAt === 'number') item.savedAt = o.savedAt;
  if (typeof o.updatedAt === 'number') item.updatedAt = o.updatedAt;
  if (typeof o.clipCount === 'number') item.clipCount = o.clipCount;
  if (typeof o.duration === 'number') item.duration = o.duration;
  if (typeof o.width === 'number') item.width = o.width;
  if (typeof o.height === 'number') item.height = o.height;
  if (typeof o.fps === 'number') item.fps = o.fps;
  if (typeof o.poster === 'string') item.poster = o.poster;
  if (typeof o.missing === 'boolean') item.missing = o.missing;
  return item;
}

function basenameOf(p: string): string {
  return p.split(/[\\/]/).pop() || p;
}

export function normalizeAutosave(raw: unknown): AutosaveItem | null {
  const o = asObject(raw);
  const id = str(o.id, '').trim();
  if (!id) return null;
  return {
    id,
    name: str(o.name, 'Untitled Project'),
    savedAt: finite(o.savedAt, 0),
    clipCount: Math.max(0, Math.round(finite(o.clipCount, 0))),
    trackCount: Math.max(0, Math.round(finite(o.trackCount, 0))),
    duration: Math.max(0, finite(o.duration, 0)),
  };
}

export function projectFromMediaInfo(info: unknown): MediaItem | null {
  const o = asObject(info);
  const path = str(o.path, '').trim();
  if (!path) return null;
  return normalizeMedia(o, 0);
}

/** Convert generated project file names into sane display names. */
export function projectDisplayName(name: string): string {
  return sanitizeFileName(name || 'Untitled Project');
}

export const normalizedHex = (v: string, fallback = '#000000') => {
  if (isHexColor(v)) return v.toUpperCase();
  const [r, g, b] = hexToRgb(v);
  return `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase()}` || fallback;
};
