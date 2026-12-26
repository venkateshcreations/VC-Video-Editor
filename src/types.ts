export type MediaKind = 'video' | 'audio' | 'image';
export type ClipKind = 'video' | 'image' | 'audio' | 'text';
export type TrackKind = 'video' | 'audio' | 'text' | 'overlay';
export type OverlayKind = 'text' | 'shape' | 'sticker';
export type ExportFormat = 'mp4' | 'mov' | 'webm';
export type ExportCodec = 'h264' | 'hevc' | 'vp9';
export type ExportQuality = 'best' | 'high' | 'balanced' | 'small';
export type ExportResolution = 'source' | '480p' | '720p' | '1080p' | '1440p' | '4k';
export type ExportFps = 'source' | '24' | '25' | '30' | '50' | '60';
export type HardwarePref = 'auto' | 'nvenc' | 'qsv' | 'amf' | 'none';
export type AudioCodec = 'aac' | 'mp3' | 'opus';

export type EffectType =
  | 'blur'
  | 'sharpen'
  | 'vignette'
  | 'grain'
  | 'bw'
  | 'sepia'
  | 'saturation'
  | 'contrast'
  | 'brightness'
  | 'hue'
  | 'exposure'
  | 'glow';

export type TransitionType =
  | 'fade'
  | 'crossDissolve'
  | 'wipeLeft'
  | 'wipeRight'
  | 'slideLeft'
  | 'slideRight'
  | 'slideUp'
  | 'slideDown'
  | 'zoom'
  | 'push'
  | 'blur'
  | 'dipBlack'
  | 'dipWhite';

export interface MediaInfo {
  path: string;
  name: string;
  kind: string;
  duration: number;
  width: number;
  height: number;
  fps: number;
  videoCodec: string;
  audioCodec: string;
  container: string;
  hasAudio: boolean;
  hasVideo: boolean;
  fileSize: number;
  bitrate: number;
  sampleRate: number;
  channels: number;
  webPlayable: boolean;
  rotation: number;
}

export interface MediaItem {
  id: string;
  path: string;
  name: string;
  kind: MediaKind;
  duration: number;
  width: number;
  height: number;
  fps: number;
  videoCodec: string;
  audioCodec: string;
  container: string;
  hasAudio: boolean;
  hasVideo: boolean;
  fileSize: number;
  bitrate: number;
  sampleRate: number;
  channels: number;
  webPlayable: boolean;
  rotation: number;
  /** Absolute path to a generated preview proxy, when available. */
  proxyPath?: string | null;
  /** True when the source file could not be found on disk (transient). */
  missing?: boolean;
}

export interface Transform {
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export interface Crop {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ColorAdj {
  brightness: number;
  contrast: number;
  saturation: number;
  temperature: number;
  tint: number;
  highlights: number;
  shadows: number;
  exposure: number;
  gamma: number;
  vibrance: number;
  hue: number;
}

export interface EffectInst {
  id: string;
  type: EffectType;
  intensity: number;
  enabled: boolean;
}

export interface TransitionInst {
  type: TransitionType;
  duration: number;
}

export interface TextStyleData {
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  italic: boolean;
  color: string;
  align: 'left' | 'center' | 'right';
  lineHeight: number;
  letterSpacing: number;
  uppercase: boolean;
  background: {
    enabled: boolean;
    color: string;
    opacity: number;
    paddingX: number;
    paddingY: number;
    radius: number;
  };
  outline: {
    enabled: boolean;
    color: string;
    width: number;
  };
  shadow: {
    enabled: boolean;
    color: string;
    blur: number;
    offsetX: number;
    offsetY: number;
  };
  accent: {
    enabled: boolean;
    color: string;
    width: number;
  };
}

export type ShapeType =
  | 'rectangle'
  | 'roundedRect'
  | 'circle'
  | 'triangle'
  | 'star'
  | 'heart'
  | 'diamond'
  | 'arrowRight'
  | 'arrowLeft'
  | 'speechBubble'
  | 'pill'
  | 'ring'
  | 'line'
  | 'check'
  | 'play'
  | 'cross'
  | 'badge'
  | 'emoji';

export interface ShapeData {
  shape: ShapeType;
  fill: string;
  fillOpacity: number;
  stroke: string;
  strokeWidth: number;
  widthFrac: number;
  aspect: number;
  cornerRadius: number;
  shadow: boolean;
  emoji?: string;
  label?: string;
  fg?: string;
}

export type KeyframeProperty = 'opacity' | 'x' | 'y' | 'scale' | 'rotation' | 'volume';
export type KeyframeEasing = 'linear' | 'easeInOut';

export interface Keyframe {
  id: string;
  time: number;
  value: number;
  easing?: KeyframeEasing;
}

export interface Clip {
  id: string;
  trackId: string;
  kind: ClipKind;
  mediaId?: string | null;
  name: string;
  start: number;
  duration: number;
  inPoint: number;
  speed: number;
  opacity: number;
  volume: number;
  fadeIn: number;
  fadeOut: number;
  audioFadeIn: number;
  audioFadeOut: number;
  muted: boolean;
  transform: Transform;
  crop: Crop;
  color: ColorAdj;
  effects: EffectInst[];
  transitionIn: TransitionInst | null;
  transitionOut: TransitionInst | null;
  textOverlayPath?: string | null;
  /** Frontend-only overlay markers (ignored by the export engine). */
  overlayKind?: OverlayKind;
  textData?: TextStyleData;
  shapeData?: ShapeData;
  keyframes?: Partial<Record<KeyframeProperty, Keyframe[]>>;
}

export interface Track {
  id: string;
  kind: TrackKind;
  name: string;
  locked: boolean;
  hidden: boolean;
  muted: boolean;
  solo?: boolean;
  volume: number;
  height: number;
}

export interface Marker {
  id: string;
  time: number;
  label: string;
  color: string;
}

export interface ProjectSettings {
  width: number;
  height: number;
  fps: number;
  background: string;
}

export interface ExportSettings {
  format: ExportFormat;
  codec: ExportCodec;
  resolution: ExportResolution;
  fps: ExportFps;
  quality: ExportQuality;
  rateControl: 'quality' | 'bitrate';
  bitrateKbps: number;
  crf: number;
  preset: string;
  hardware: HardwarePref;
  audioCodec: AudioCodec;
  audioBitrateKbps: number;
  fileName: string;
}

export interface Project {
  version: number;
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  savedAt?: number;
  settings: ProjectSettings;
  tracks: Track[];
  clips: Clip[];
  media: MediaItem[];
  markers?: Marker[];
  exportSettings: ExportSettings;
  /** Where this project was last saved (optional hint stored for autosave recovery). */
  savedPath?: string | null;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  uiScale: number;
  previewQuality: 'auto' | 'full' | 'proxy';
  proxyMode: 'auto' | 'always' | 'off';
  autosaveIntervalSec: number;
  defaultExportDir: string;
  defaultProjectDir: string;
  hardwareEncoding: boolean;
  shortcuts: Record<string, string>;
  showWelcome: boolean;
  confirmDelete: boolean;
  revealAfterExport: boolean;
  lastNewProject?: { width: number; height: number; fps: number };
}

export interface AppInfo {
  appName: string;
  appVersion: string;
  os: string;
  arch: string;
  ffmpegReady: boolean;
  ffmpegVersion: string;
  dataDir: string;
  cacheDir: string;
  generatedDir: string;
  autosaveDir: string;
}

export interface CacheUsage {
  cacheBytes: number;
  thumbsBytes: number;
  waveformsBytes: number;
  proxiesBytes: number;
  tmpBytes: number;
  generatedBytes: number;
  autosavesBytes: number;
  dataBytes: number;
}

export interface RecentItem {
  path: string;
  name: string;
  savedAt?: number;
  updatedAt?: number;
  clipCount?: number;
  duration?: number;
  width?: number;
  height?: number;
  fps?: number;
  poster?: string;
  missing?: boolean;
}

export interface AutosaveItem {
  id: string;
  name: string;
  savedAt: number;
  clipCount: number;
  trackCount: number;
  duration: number;
}

export interface ExportProgress {
  jobId: string;
  percent: number;
  timeSec: number;
  totalSec: number;
  fps: number;
  speed: number;
  etaSec: number | null;
  encoder: string;
}

export interface ExportDone {
  jobId: string;
  success: boolean;
  cancelled: boolean;
  outputPath: string;
  error: string | null;
  encoder: string;
  elapsedMs: number;
  fileSize: number;
}

export interface ExportOutcome {
  jobId: string;
  outputPath: string;
  cancelled: boolean;
  encoder: string;
  elapsedMs: number;
  fileSize: number;
}

export interface Toast {
  id: string;
  type: 'info' | 'success' | 'error' | 'warning';
  title: string;
  message?: string;
}

export type ModalState =
  | null
  | { type: 'new' }
  | { type: 'export' }
  | { type: 'settings'; tab?: string }
  | { type: 'relink' }
  | { type: 'record' }
  | { type: 'confirm'; title: string; message: string; confirmLabel?: string; danger?: boolean; onConfirm: () => void }
  | { type: 'shortcuts' };

export interface MediaCache {
  thumbs: Record<string, string>;
  waveforms: Record<string, number[]>;
}
