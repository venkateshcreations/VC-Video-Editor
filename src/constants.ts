import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Blend,
  ChevronsRight,
  Coffee,
  Contrast,
  Droplet,
  Droplets,
  Film,
  Flame,
  Focus,
  Layers,
  Moon,
  Palette,
  Sparkles,
  Sun,
  SunMedium,
  Wind,
  ZoomIn,
  Aperture,
  CircleDot,
  type LucideIcon,
} from 'lucide-react';
import type {
  AppSettings,
  AudioCodec,
  Clip,
  ClipKind,
  ColorAdj,
  EffectType,
  ExportCodec,
  ExportFormat,
  ExportQuality,
  ExportResolution,
  HardwarePref,
  MediaItem,
  Project,
  ShapeData,
  ShapeType,
  TextStyleData,
  Track,
  TrackKind,
  TransitionType,
} from './types';

export const APP_NAME = 'VC-Video Editor';

export const TRACK_COLORS: Record<TrackKind, string> = {
  video: '99, 132, 255',
  audio: '45, 204, 172',
  text: '182, 132, 255',
  overlay: '255, 166, 87',
};

export const TRACK_KIND_LABEL: Record<TrackKind, string> = {
  video: 'Video',
  audio: 'Audio',
  text: 'Text',
  overlay: 'Overlay',
};

export const TRACK_DEFAULT_HEIGHT: Record<TrackKind, number> = {
  video: 68,
  audio: 56,
  text: 58,
  overlay: 58,
};

export const MIN_TRACK_HEIGHT = 40;
export const MAX_TRACK_HEIGHT = 160;

export const BASE_DURATION: Record<string, number> = {
  video: 5,
  audio: 5,
  image: 5,
  text: 4,
  shape: 4,
  sticker: 4,
};

export const DEFAULT_BACKGROUND = '#000000';

export const COLOR_DEFAULTS: ColorAdj = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  temperature: 0,
  tint: 0,
  highlights: 0,
  shadows: 0,
  exposure: 0,
  gamma: 0,
  vibrance: 0,
  hue: 0,
};

export interface ColorSliderDef {
  key: keyof ColorAdj;
  label: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
}

export const COLOR_SLIDERS: ColorSliderDef[] = [
  { key: 'brightness', label: 'Brightness', min: -100, max: 100, step: 1 },
  { key: 'contrast', label: 'Contrast', min: -100, max: 100, step: 1 },
  { key: 'saturation', label: 'Saturation', min: -100, max: 100, step: 1 },
  { key: 'exposure', label: 'Exposure', min: -100, max: 100, step: 1 },
  { key: 'temperature', label: 'Temperature', min: -100, max: 100, step: 1 },
  { key: 'tint', label: 'Tint', min: -100, max: 100, step: 1 },
  { key: 'highlights', label: 'Highlights', min: -100, max: 100, step: 1 },
  { key: 'shadows', label: 'Shadows', min: -100, max: 100, step: 1 },
  { key: 'gamma', label: 'Gamma', min: -100, max: 100, step: 1 },
  { key: 'vibrance', label: 'Vibrance', min: -100, max: 100, step: 1 },
  { key: 'hue', label: 'Hue', min: -180, max: 180, step: 1, unit: '°' },
];

export interface EffectDef {
  type: EffectType;
  name: string;
  blurb: string;
  defaultIntensity: number;
  icon: LucideIcon;
  accent: string;
}

export const EFFECT_DEFS: EffectDef[] = [
  { type: 'blur', name: 'Gaussian Blur', blurb: 'Softens the entire frame', defaultIntensity: 35, icon: Droplets, accent: '#7C6CFF' },
  { type: 'sharpen', name: 'Sharpen', blurb: 'Crisps up fine detail', defaultIntensity: 45, icon: Focus, accent: '#5B9DFF' },
  { type: 'vignette', name: 'Vignette', blurb: 'Darkens the frame edges', defaultIntensity: 60, icon: Aperture, accent: '#A855F7' },
  { type: 'grain', name: 'Film Grain', blurb: 'Adds analog texture', defaultIntensity: 40, icon: Film, accent: '#F59E0B' },
  { type: 'bw', name: 'Black & White', blurb: 'Classic monochrome look', defaultIntensity: 100, icon: Contrast, accent: '#94A3B8' },
  { type: 'sepia', name: 'Sepia', blurb: 'Warm vintage tone', defaultIntensity: 80, icon: Coffee, accent: '#D97706' },
  { type: 'glow', name: 'Dream Glow', blurb: 'Soft luminous bloom', defaultIntensity: 55, icon: Sparkles, accent: '#F472B6' },
  { type: 'brightness', name: 'Brightness', blurb: 'Lighten or darken', defaultIntensity: 50, icon: SunMedium, accent: '#FBBF24' },
  { type: 'contrast', name: 'Contrast', blurb: 'Punchier tonality', defaultIntensity: 50, icon: CircleDot, accent: '#60A5FA' },
  { type: 'saturation', name: 'Saturation', blurb: 'Intensity of color', defaultIntensity: 50, icon: Droplet, accent: '#22D3EE' },
  { type: 'hue', name: 'Hue Shift', blurb: 'Rotate the color wheel', defaultIntensity: 50, icon: Palette, accent: '#C084FC' },
  { type: 'exposure', name: 'Exposure', blurb: 'Film-style exposure lift', defaultIntensity: 50, icon: Flame, accent: '#FB923C' },
];

export const EFFECT_MAP: Record<EffectType, EffectDef> = Object.fromEntries(
  EFFECT_DEFS.map((d) => [d.type, d])
) as Record<EffectType, EffectDef>;

export interface TransitionDef {
  type: TransitionType;
  name: string;
  blurb: string;
  icon: LucideIcon;
  group: 'alpha' | 'geometric' | 'white';
  defaultDuration: number;
}

export const TRANSITION_DEFS: TransitionDef[] = [
  { type: 'fade', name: 'Fade', blurb: 'Smooth opacity blend from transparent', icon: Blend, group: 'alpha', defaultDuration: 0.5 },
  { type: 'crossDissolve', name: 'Cross Dissolve', blurb: 'Classic dissolve in and out', icon: Layers, group: 'alpha', defaultDuration: 0.6 },
  { type: 'wipeLeft', name: 'Wipe Left', blurb: 'Soft fade styled as a left wipe', icon: ArrowLeft, group: 'alpha', defaultDuration: 0.5 },
  { type: 'wipeRight', name: 'Wipe Right', blurb: 'Soft fade styled as a right wipe', icon: ArrowRight, group: 'alpha', defaultDuration: 0.5 },
  { type: 'slideLeft', name: 'Slide Left', blurb: 'Slides in from the left edge', icon: ArrowLeft, group: 'geometric', defaultDuration: 0.5 },
  { type: 'slideRight', name: 'Slide Right', blurb: 'Slides in from the right edge', icon: ArrowRight, group: 'geometric', defaultDuration: 0.5 },
  { type: 'slideUp', name: 'Slide Up', blurb: 'Slides in from below', icon: ArrowUp, group: 'geometric', defaultDuration: 0.5 },
  { type: 'slideDown', name: 'Slide Down', blurb: 'Slides in from above', icon: ArrowDown, group: 'geometric', defaultDuration: 0.5 },
  { type: 'zoom', name: 'Zoom', blurb: 'Fades in with a soft zoom feel', icon: ZoomIn, group: 'alpha', defaultDuration: 0.5 },
  { type: 'push', name: 'Push', blurb: 'Pushes across from the right', icon: ChevronsRight, group: 'geometric', defaultDuration: 0.55 },
  { type: 'blur', name: 'Blur', blurb: 'Soft focus-in opacity blend', icon: Wind, group: 'alpha', defaultDuration: 0.5 },
  { type: 'dipBlack', name: 'Dip to Black', blurb: 'Fades down through black', icon: Moon, group: 'alpha', defaultDuration: 0.6 },
  { type: 'dipWhite', name: 'Dip to White', blurb: 'Flashes through white', icon: Sun, group: 'white', defaultDuration: 0.5 },
];

export const TRANSITION_MAP: Record<TransitionType, TransitionDef> = Object.fromEntries(
  TRANSITION_DEFS.map((d) => [d.type, d])
) as Record<TransitionType, TransitionDef>;

export const ALPHA_TRANSITIONS: ReadonlySet<string> = new Set([
  'fade',
  'crossDissolve',
  'wipeLeft',
  'wipeRight',
  'zoom',
  'blur',
  'dipBlack',
]);

/* ------------------------------------------------------------------ */
/*  Text presets                                                      */
/* ------------------------------------------------------------------ */

export interface TextPresetDef {
  id: string;
  name: string;
  blurb: string;
  sample: string;
  duration: number;
  transitionIn?: { type: TransitionType; duration: number };
  transitionOut?: { type: TransitionType; duration: number };
  style: TextStyleData;
  /** CSS preview hints for the panel card thumbnail */
  preview: {
    fontFamily: string;
    fontWeight: number;
    fontSize: number;
    letterSpacing: string;
    textTransform?: 'uppercase' | 'none';
    fontStyle?: 'italic';
    color: string;
    background?: string;
    padding?: string;
    borderRadius?: string;
    borderLeft?: string;
    textShadow?: string;
    lineHeight?: number;
    textAlign?: 'left' | 'center' | 'right';
  };
}

const baseText = (): TextStyleData => ({
  text: '',
  fontFamily: 'Segoe UI',
  fontSize: 56,
  fontWeight: 700,
  italic: false,
  color: '#FFFFFF',
  align: 'center',
  lineHeight: 1.25,
  letterSpacing: 0,
  uppercase: false,
  background: { enabled: false, color: '#0B0F1A', opacity: 0.72, paddingX: 30, paddingY: 14, radius: 14 },
  outline: { enabled: false, color: '#000000', width: 6 },
  shadow: { enabled: true, color: '#000000', blur: 18, offsetX: 0, offsetY: 6 },
  accent: { enabled: false, color: '#7C6CFF', width: 10 },
});

export const TEXT_PRESETS: TextPresetDef[] = [
  {
    id: 'cinematic',
    name: 'Cinematic',
    blurb: 'Wide serif titles with refined spacing',
    sample: 'CHAPTER ONE',
    duration: 5,
    transitionIn: { type: 'fade', duration: 0.8 },
    transitionOut: { type: 'fade', duration: 0.8 },
    style: {
      ...baseText(),
      text: 'CHAPTER ONE',
      fontFamily: 'Georgia',
      fontSize: 64,
      fontWeight: 700,
      uppercase: true,
      letterSpacing: 14,
      lineHeight: 1.2,
      color: '#F7F3EA',
      shadow: { enabled: true, color: '#000000', blur: 26, offsetX: 0, offsetY: 8 },
      accent: { enabled: true, color: '#E7C27D', width: 6 },
    },
    preview: {
      fontFamily: 'Georgia, serif',
      fontWeight: 700,
      fontSize: 15,
      letterSpacing: '0.32em',
      textTransform: 'uppercase',
      color: '#F7F3EA',
      textShadow: '0 2px 10px rgba(0,0,0,0.85)',
    },
  },
  {
    id: 'minimal',
    name: 'Minimal',
    blurb: 'Clean, airy and understated',
    sample: 'Less, but better.',
    duration: 4,
    style: {
      ...baseText(),
      text: 'Less, but better.',
      fontFamily: 'Segoe UI',
      fontSize: 50,
      fontWeight: 300,
      letterSpacing: 5,
      lineHeight: 1.3,
      color: '#FFFFFF',
      shadow: { enabled: true, color: '#000000', blur: 14, offsetX: 0, offsetY: 4 },
    },
    preview: {
      fontFamily: '"Segoe UI", sans-serif',
      fontWeight: 300,
      fontSize: 17,
      letterSpacing: '0.18em',
      color: '#FFFFFF',
      textShadow: '0 2px 8px rgba(0,0,0,0.7)',
    },
  },
  {
    id: 'subtitle',
    name: 'Modern Subtitle',
    blurb: 'Rounded dark plate with crisp type',
    sample: 'Your story starts here.',
    duration: 4,
    style: {
      ...baseText(),
      text: 'Your story starts here.',
      fontFamily: 'Segoe UI',
      fontSize: 40,
      fontWeight: 600,
      letterSpacing: 0.4,
      lineHeight: 1.35,
      color: '#FFFFFF',
      background: { enabled: true, color: '#0B0F1A', opacity: 0.76, paddingX: 34, paddingY: 16, radius: 18 },
      shadow: { enabled: false, color: '#000000', blur: 0, offsetX: 0, offsetY: 0 },
    },
    preview: {
      fontFamily: '"Segoe UI", sans-serif',
      fontWeight: 600,
      fontSize: 12.5,
      letterSpacing: '0.01em',
      color: '#FFFFFF',
      background: 'rgba(11,15,26,0.82)',
      padding: '7px 14px',
      borderRadius: '10px',
    },
  },
  {
    id: 'headline',
    name: 'Bold Headline',
    blurb: 'Heavy impact display type',
    sample: 'MAKE IT BOLD',
    duration: 4,
    transitionIn: { type: 'zoom', duration: 0.35 },
    style: {
      ...baseText(),
      text: 'MAKE IT BOLD',
      fontFamily: 'Impact',
      fontSize: 120,
      fontWeight: 900,
      uppercase: true,
      letterSpacing: 2,
      lineHeight: 1.04,
      color: '#FFFFFF',
      outline: { enabled: true, color: '#0B0F1A', width: 8 },
      shadow: { enabled: true, color: '#000000', blur: 22, offsetX: 0, offsetY: 8 },
    },
    preview: {
      fontFamily: 'Impact, "Arial Black", sans-serif',
      fontWeight: 900,
      fontSize: 22,
      letterSpacing: '0.03em',
      textTransform: 'uppercase',
      color: '#FFFFFF',
      textShadow: '0 2px 0 #0B0F1A, 0 0 12px rgba(0,0,0,0.6)',
    },
  },
  {
    id: 'social',
    name: 'Social Caption',
    blurb: 'Thick outline built for short-form video',
    sample: 'WAIT FOR IT…',
    duration: 4,
    style: {
      ...baseText(),
      text: 'WAIT FOR IT…',
      fontFamily: 'Arial Black',
      fontSize: 86,
      fontWeight: 900,
      uppercase: true,
      letterSpacing: 1.5,
      lineHeight: 1.08,
      color: '#FFFFFF',
      outline: { enabled: true, color: '#000000', width: 12 },
      shadow: { enabled: true, color: '#000000', blur: 16, offsetX: 0, offsetY: 6 },
    },
    preview: {
      fontFamily: '"Arial Black", Impact, sans-serif',
      fontWeight: 900,
      fontSize: 17,
      letterSpacing: '0.02em',
      textTransform: 'uppercase',
      color: '#FFFFFF',
      textShadow: '-1.5px -1.5px 0 #000, 1.5px -1.5px 0 #000, -1.5px 1.5px 0 #000, 1.5px 1.5px 0 #000, 0 3px 8px rgba(0,0,0,0.6)',
    },
  },
  {
    id: 'lowerthird',
    name: 'Lower Third',
    blurb: 'Name and role tag with accent bar',
    sample: 'Your Name\nRole · Company',
    duration: 5,
    style: {
      ...baseText(),
      text: 'Your Name\nRole · Company',
      fontFamily: 'Segoe UI',
      fontSize: 40,
      fontWeight: 600,
      align: 'left',
      lineHeight: 1.3,
      letterSpacing: 0.4,
      color: '#FFFFFF',
      background: { enabled: true, color: '#10141F', opacity: 0.86, paddingX: 36, paddingY: 22, radius: 14 },
      shadow: { enabled: true, color: '#000000', blur: 24, offsetX: 0, offsetY: 8 },
      accent: { enabled: true, color: '#7C6CFF', width: 10 },
    },
    preview: {
      fontFamily: '"Segoe UI", sans-serif',
      fontWeight: 600,
      fontSize: 11.5,
      letterSpacing: '0.01em',
      color: '#FFFFFF',
      background: 'rgba(16,20,31,0.92)',
      padding: '8px 14px',
      borderRadius: '8px',
      borderLeft: '4px solid #7C6CFF',
      textAlign: 'left',
      lineHeight: 1.35,
    },
  },
  {
    id: 'intro',
    name: 'Intro Title',
    blurb: 'Wide tracked display opener',
    sample: 'VC VIDEO EDITOR',
    duration: 4.5,
    transitionIn: { type: 'zoom', duration: 0.6 },
    transitionOut: { type: 'fade', duration: 0.5 },
    style: {
      ...baseText(),
      text: 'VC VIDEO EDITOR',
      fontFamily: 'Bahnschrift',
      fontSize: 92,
      fontWeight: 800,
      uppercase: true,
      letterSpacing: 18,
      lineHeight: 1.08,
      color: '#FFFFFF',
      shadow: { enabled: true, color: '#000000', blur: 30, offsetX: 0, offsetY: 10 },
    },
    preview: {
      fontFamily: 'Bahnschrift, "Segoe UI", sans-serif',
      fontWeight: 800,
      fontSize: 15.5,
      letterSpacing: '0.34em',
      textTransform: 'uppercase',
      color: '#FFFFFF',
      textShadow: '0 2px 12px rgba(0,0,0,0.85)',
    },
  },
  {
    id: 'credits',
    name: 'End Credits',
    blurb: 'Quiet centered credit roll',
    sample: 'Directed by\nYour Name',
    duration: 6,
    transitionIn: { type: 'fade', duration: 0.6 },
    transitionOut: { type: 'fade', duration: 0.6 },
    style: {
      ...baseText(),
      text: 'Directed by\nYour Name',
      fontFamily: 'Segoe UI',
      fontSize: 34,
      fontWeight: 400,
      letterSpacing: 2.2,
      lineHeight: 1.75,
      color: '#F3F0EA',
      shadow: { enabled: true, color: '#000000', blur: 10, offsetX: 0, offsetY: 3 },
    },
    preview: {
      fontFamily: '"Segoe UI", sans-serif',
      fontWeight: 400,
      fontSize: 11,
      letterSpacing: '0.14em',
      color: '#F3F0EA',
      lineHeight: 1.7,
      textShadow: '0 1px 6px rgba(0,0,0,0.7)',
    },
  },
];

export const TEXT_FONT_FAMILIES = [
  'Segoe UI',
  'Bahnschrift',
  'Georgia',
  'Impact',
  'Arial Black',
  'Franklin Gothic Medium',
  'Trebuchet MS',
  'Verdana',
  'Palatino Linotype',
  'Rockwell',
  'Candara',
  'Corbel',
  'Tahoma',
  'Cascadia Mono',
  'Consolas',
];

export const TEXT_FONT_WEIGHTS = [
  { value: 300, label: 'Light' },
  { value: 400, label: 'Regular' },
  { value: 600, label: 'Semibold' },
  { value: 700, label: 'Bold' },
  { value: 800, label: 'Extra Bold' },
  { value: 900, label: 'Black' },
];

/* ------------------------------------------------------------------ */
/*  Shapes & stickers                                                 */
/* ------------------------------------------------------------------ */

export interface ShapeDef {
  shape: ShapeType;
  name: string;
  aspect: number;
  widthFrac: number;
  cornerRadius?: number;
}

export const SHAPE_DEFS: ShapeDef[] = [
  { shape: 'rectangle', name: 'Rectangle', aspect: 1.6, widthFrac: 0.36 },
  { shape: 'roundedRect', name: 'Rounded', aspect: 1.6, widthFrac: 0.36, cornerRadius: 42 },
  { shape: 'circle', name: 'Circle', aspect: 1, widthFrac: 0.26 },
  { shape: 'triangle', name: 'Triangle', aspect: 1.1, widthFrac: 0.28 },
  { shape: 'star', name: 'Star', aspect: 1, widthFrac: 0.28 },
  { shape: 'heart', name: 'Heart', aspect: 1.1, widthFrac: 0.26 },
  { shape: 'diamond', name: 'Diamond', aspect: 0.85, widthFrac: 0.24 },
  { shape: 'arrowRight', name: 'Arrow Right', aspect: 1.7, widthFrac: 0.32 },
  { shape: 'arrowLeft', name: 'Arrow Left', aspect: 1.7, widthFrac: 0.32 },
  { shape: 'speechBubble', name: 'Speech Bubble', aspect: 1.35, widthFrac: 0.34 },
  { shape: 'pill', name: 'Pill', aspect: 2.3, widthFrac: 0.34 },
  { shape: 'ring', name: 'Ring', aspect: 1, widthFrac: 0.26 },
  { shape: 'line', name: 'Divider Line', aspect: 8, widthFrac: 0.5 },
  { shape: 'check', name: 'Check Mark', aspect: 1.1, widthFrac: 0.24 },
  { shape: 'play', name: 'Play Button', aspect: 1, widthFrac: 0.24 },
  { shape: 'cross', name: 'Cross', aspect: 1, widthFrac: 0.24 },
  { shape: 'badge', name: 'Badge', aspect: 1.9, widthFrac: 0.3 },
];

export const SHAPE_MAP: Record<ShapeType, ShapeDef> = Object.fromEntries(
  SHAPE_DEFS.map((d) => [d.shape, d])
) as Record<ShapeType, ShapeDef>;

export const SHAPE_PALETTE = ['#7C6CFF', '#5B9DFF', '#2DD4BF', '#F472B6', '#FBBF24', '#FB7185', '#34D399', '#FFFFFF', '#111827'];

export function makeShapeData(shape: ShapeType, overrides: Partial<ShapeData> = {}): ShapeData {
  if (shape === 'emoji') {
    return {
      shape: 'emoji',
      fill: '#FFFFFF',
      fillOpacity: 1,
      stroke: '#FFFFFF',
      strokeWidth: 0,
      widthFrac: 0.26,
      aspect: 1,
      cornerRadius: 0,
      shadow: true,
      emoji: '⭐',
      ...overrides,
    };
  }
  const def = SHAPE_MAP[shape] ?? SHAPE_MAP.rectangle;
  return {
    shape: def.shape,
    fill: '#7C6CFF',
    fillOpacity: 1,
    stroke: '#FFFFFF',
    strokeWidth: 0,
    widthFrac: def.widthFrac,
    aspect: def.aspect,
    cornerRadius: def.cornerRadius ?? 20,
    shadow: true,
    ...overrides,
  };
}

export const STICKER_EMOJIS = [
  '🔥', '✨', '💜', '⭐', '❤️', '😂', '😍', '🤯', '🎬', '🎥',
  '🎵', '🎧', '👏', '🙌', '💯', '✅', '⚡', '🚀', '🎉', '🏆',
  '📌', '🔔', '💡', '👍', '😎', '🤩', '😱', '🥳', '📣', '💬',
  '🤍', '💙', '💚', '🧡', '🌟', '🎯', '🍿', '🎞️', '📸', '🕹️',
];

export const STICKER_BADGES: { label: string; fill: string; fg: string }[] = [
  { label: 'NEW', fill: '#7C6CFF', fg: '#FFFFFF' },
  { label: 'SUBSCRIBE', fill: '#FF3B5C', fg: '#FFFFFF' },
  { label: 'LIKE', fill: '#3B82F6', fg: '#FFFFFF' },
  { label: 'FOLLOW', fill: '#111827', fg: '#FFFFFF' },
  { label: 'SALE', fill: '#F59E0B', fg: '#111827' },
  { label: 'LIVE', fill: '#EF4444', fg: '#FFFFFF' },
  { label: 'EP 01', fill: '#10B981', fg: '#04231A' },
  { label: '★ TOP PICK', fill: '#8B5CF6', fg: '#FFFFFF' },
];

export function makeEmojiSticker(emoji: string): ShapeData {
  return makeShapeData('emoji', {
    emoji,
    fill: '#FFFFFF',
    widthFrac: 0.26,
    aspect: 1,
    shadow: true,
  });
}

export function makeBadgeSticker(label: string, fill: string, fg: string): ShapeData {
  const widthFrac = Math.min(0.56, Math.max(0.2, 0.115 + label.length * 0.034));
  return makeShapeData('badge', {
    label,
    fill,
    fg,
    widthFrac,
    aspect: 2.9,
    cornerRadius: 60,
    shadow: true,
  });
}

/* ------------------------------------------------------------------ */
/*  Export options                                                    */
/* ------------------------------------------------------------------ */

export const FORMAT_OPTIONS: { value: ExportFormat; label: string; blurb: string }[] = [
  { value: 'mp4', label: 'MP4', blurb: 'H.264 / HEVC · plays almost anywhere' },
  { value: 'mov', label: 'MOV', blurb: 'QuickTime container · H.264 / HEVC' },
  { value: 'webm', label: 'WebM', blurb: 'Open format · VP9 video + Opus audio' },
];

export const CODEC_OPTIONS: Record<ExportFormat, { value: ExportCodec; label: string; blurb: string }[]> = {
  mp4: [
    { value: 'h264', label: 'H.264 (AVC)', blurb: 'Fast and compatible' },
    { value: 'hevc', label: 'HEVC (H.265)', blurb: 'Smaller files' },
  ],
  mov: [
    { value: 'h264', label: 'H.264 (AVC)', blurb: 'Fast and compatible' },
    { value: 'hevc', label: 'HEVC (H.265)', blurb: 'Smaller files' },
  ],
  webm: [{ value: 'vp9', label: 'VP9', blurb: 'Best quality for WebM' }],
};

export const QUALITY_OPTIONS: { value: ExportQuality; label: string; blurb: string; crf: number }[] = [
  { value: 'best', label: 'Best', blurb: 'Largest file, highest detail', crf: 15 },
  { value: 'high', label: 'High', blurb: 'Great quality, sensible size', crf: 18 },
  { value: 'balanced', label: 'Balanced', blurb: 'Recommended for most videos', crf: 21 },
  { value: 'small', label: 'Smaller File', blurb: 'Smallest size, lighter detail', crf: 26 },
];

export interface ExportPresetDef {
  id: string;
  label: string;
  patch: Partial<import('./types').ExportSettings>;
}

export const EXPORT_PRESETS: ExportPresetDef[] = [
  {
    id: 'youtube-1080',
    label: 'YouTube 1080p',
    patch: { format: 'mp4', codec: 'h264', resolution: '1080p', fps: '30', quality: 'high', crf: 18, audioCodec: 'aac', audioBitrateKbps: 192 },
  },
  {
    id: '4k-master',
    label: '4K Master',
    patch: { format: 'mp4', codec: 'hevc', resolution: '4k', fps: 'source', quality: 'best', crf: 15, audioCodec: 'aac', audioBitrateKbps: 320 },
  },
  {
    id: 'fast-720',
    label: 'Fast Share 720p',
    patch: { format: 'mp4', codec: 'h264', resolution: '720p', fps: '30', quality: 'balanced', crf: 21, audioCodec: 'aac', audioBitrateKbps: 160 },
  },
  {
    id: 'webm-compact',
    label: 'WebM Compact',
    patch: { format: 'webm', codec: 'vp9', resolution: '1080p', fps: 'source', quality: 'balanced', crf: 24, audioCodec: 'opus', audioBitrateKbps: 160 },
  },
];

export const RESOLUTION_OPTIONS: { value: ExportResolution; label: string }[] = [
  { value: 'source', label: 'Project resolution' },
  { value: '480p', label: '480p · SD' },
  { value: '720p', label: '720p · HD' },
  { value: '1080p', label: '1080p · Full HD' },
  { value: '1440p', label: '1440p · QHD' },
  { value: '4k', label: '2160p · 4K UHD' },
];

export const FPS_OPTIONS: { value: string; label: string }[] = [
  { value: 'source', label: 'Project fps' },
  { value: '24', label: '24 fps · Cinema' },
  { value: '25', label: '25 fps · PAL' },
  { value: '30', label: '30 fps' },
  { value: '50', label: '50 fps' },
  { value: '60', label: '60 fps · Smooth' },
];

export const PRESET_OPTIONS = [
  { value: 'ultrafast', label: 'Ultrafast' },
  { value: 'superfast', label: 'Superfast' },
  { value: 'veryfast', label: 'Very Fast' },
  { value: 'faster', label: 'Faster' },
  { value: 'fast', label: 'Fast' },
  { value: 'medium', label: 'Medium (balanced)' },
  { value: 'slow', label: 'Slow' },
  { value: 'slower', label: 'Slower' },
  { value: 'veryslow', label: 'Very Slow' },
];

export const AUDIO_CODEC_OPTIONS: Record<'mp4' | 'mov', { value: AudioCodec; label: string }[]> = {
  mp4: [
    { value: 'aac', label: 'AAC' },
    { value: 'mp3', label: 'MP3' },
  ],
  mov: [
    { value: 'aac', label: 'AAC' },
    { value: 'mp3', label: 'MP3' },
  ],
};

export const AUDIO_BITRATE_OPTIONS = [128, 160, 192, 256, 320];

export const HARDWARE_LABELS: Record<string, string> = {
  nvenc: 'NVIDIA NVENC',
  qsv: 'Intel Quick Sync',
  amf: 'AMD AMF',
};

export const RESOLUTION_SHORT: Record<ExportResolution, number> = {
  source: 0,
  '480p': 480,
  '720p': 720,
  '1080p': 1080,
  '1440p': 1440,
  '4k': 2160,
};

export const NEW_PROJECT_PRESETS: { name: string; width: number; height: number; blurb: string }[] = [
  { name: 'YouTube · 16:9', width: 1280, height: 720, blurb: '1280 × 720 · landscape' },
  { name: 'Full HD · 16:9', width: 1920, height: 1080, blurb: '1920 × 1080 · landscape' },
  { name: 'Vertical Shorts · 9:16', width: 720, height: 1280, blurb: '720 × 1280 · vertical' },
  { name: 'Square Social · 1:1', width: 1080, height: 1080, blurb: '1080 × 1080 · square' },
  { name: 'Classic · 4:3', width: 1024, height: 768, blurb: '1024 × 768 · classic' },
  { name: 'Cinema · 21:9', width: 1680, height: 720, blurb: '1680 × 720 · ultrawide' },
];

export const PROJECT_FPS_OPTIONS = [24, 25, 30, 50, 60];

export const BG_SWATCHES = ['#000000', '#0B0F1A', '#10141F', '#1E1B4B', '#312E81', '#7C6CFF', '#5B9DFF', '#2DD4BF', '#F8FAFC', '#FFFFFF'];

/* ------------------------------------------------------------------ */
/*  Shortcuts                                                         */
/* ------------------------------------------------------------------ */

export interface ShortcutAction {
  id: string;
  label: string;
  group: 'File' | 'Playback' | 'Timeline' | 'Editing' | 'View';
  defaultCombo: string;
}

export const SHORTCUT_ACTIONS: ShortcutAction[] = [
  { id: 'newProject', label: 'New Project', group: 'File', defaultCombo: 'Ctrl+N' },
  { id: 'openProject', label: 'Open Project', group: 'File', defaultCombo: 'Ctrl+O' },
  { id: 'saveProject', label: 'Save Project', group: 'File', defaultCombo: 'Ctrl+S' },
  { id: 'saveAs', label: 'Save Project As', group: 'File', defaultCombo: 'Ctrl+Shift+S' },
  { id: 'importMedia', label: 'Import Media', group: 'File', defaultCombo: 'Ctrl+I' },
  { id: 'exportVideo', label: 'Export Video', group: 'File', defaultCombo: 'Ctrl+E' },
  { id: 'playPause', label: 'Play / Pause', group: 'Playback', defaultCombo: 'Space' },
  { id: 'goStart', label: 'Go to Start', group: 'Playback', defaultCombo: 'Home' },
  { id: 'goEnd', label: 'Go to End', group: 'Playback', defaultCombo: 'End' },
  { id: 'prevFrame', label: 'Previous Frame', group: 'Playback', defaultCombo: 'ArrowLeft' },
  { id: 'nextFrame', label: 'Next Frame', group: 'Playback', defaultCombo: 'ArrowRight' },
  { id: 'splitAtPlayhead', label: 'Split at Playhead', group: 'Timeline', defaultCombo: 'Ctrl+B' },
  { id: 'addMarker', label: 'Add / Toggle Marker', group: 'Timeline', defaultCombo: 'M' },
  { id: 'deleteSelection', label: 'Delete Selected', group: 'Timeline', defaultCombo: 'Delete' },
  { id: 'rippleDelete', label: 'Ripple Delete', group: 'Timeline', defaultCombo: 'Shift+Delete' },
  { id: 'duplicateSelection', label: 'Duplicate Selected', group: 'Editing', defaultCombo: 'Ctrl+D' },
  { id: 'copySelection', label: 'Copy Selected', group: 'Editing', defaultCombo: 'Ctrl+C' },
  { id: 'pasteAtPlayhead', label: 'Paste at Playhead', group: 'Editing', defaultCombo: 'Ctrl+V' },
  { id: 'zoomIn', label: 'Zoom Timeline In', group: 'View', defaultCombo: 'Ctrl+=' },
  { id: 'zoomOut', label: 'Zoom Timeline Out', group: 'View', defaultCombo: 'Ctrl+-' },
  { id: 'toggleSnap', label: 'Toggle Snapping', group: 'View', defaultCombo: 'N' },
];

export const DEFAULT_SHORTCUTS: Record<string, string> = Object.fromEntries(
  SHORTCUT_ACTIONS.map((a) => [a.id, a.defaultCombo])
);

export const DEFAULT_EXPORT_SETTINGS = {
  format: 'mp4' as const,
  codec: 'h264' as const,
  resolution: 'source' as const,
  fps: 'source' as const,
  quality: 'high' as const,
  rateControl: 'quality' as const,
  bitrateKbps: 8000,
  crf: 18,
  preset: 'medium',
  hardware: 'auto' as const,
  audioCodec: 'aac' as const,
  audioBitrateKbps: 192,
  fileName: '',
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'dark',
  uiScale: 1,
  previewQuality: 'auto',
  proxyMode: 'auto',
  autosaveIntervalSec: 60,
  defaultExportDir: '',
  defaultProjectDir: '',
  hardwareEncoding: true,
  shortcuts: { ...DEFAULT_SHORTCUTS },
  showWelcome: true,
  confirmDelete: false,
  revealAfterExport: false,
};

export const UI_SCALE_OPTIONS = [0.9, 1, 1.1, 1.2];
export const AUTOSAVE_OPTIONS = [
  { value: 0, label: 'Off' },
  { value: 30, label: 'Every 30 seconds' },
  { value: 60, label: 'Every minute' },
  { value: 120, label: 'Every 2 minutes' },
  { value: 300, label: 'Every 5 minutes' },
];

/* ------------------------------------------------------------------ */
/*  Factories                                                         */
/* ------------------------------------------------------------------ */

export function makeDefaultExportSettings() {
  return { ...DEFAULT_EXPORT_SETTINGS };
}

export function createClipDefaults(kind: ClipKind): Omit<Clip, 'id' | 'trackId' | 'name' | 'start' | 'duration'> {
  return {
    kind,
    mediaId: null,
    inPoint: 0,
    speed: 1,
    opacity: 1,
    volume: 1,
    fadeIn: 0,
    fadeOut: 0,
    audioFadeIn: 0,
    audioFadeOut: 0,
    muted: false,
    transform: { x: 0, y: 0, scale: 1, rotation: 0 },
    crop: { top: 0, right: 0, bottom: 0, left: 0 },
    color: { ...COLOR_DEFAULTS },
    effects: [],
    transitionIn: null,
    transitionOut: null,
    textOverlayPath: null,
  };
}

export function makeDefaultTracks(): Track[] {
  return [
    { id: 'track-text', kind: 'text', name: 'Text', locked: false, hidden: false, muted: false, volume: 1, height: TRACK_DEFAULT_HEIGHT.text },
    { id: 'track-overlay', kind: 'overlay', name: 'Overlay', locked: false, hidden: false, muted: false, volume: 1, height: TRACK_DEFAULT_HEIGHT.overlay },
    { id: 'track-video', kind: 'video', name: 'Video', locked: false, hidden: false, muted: false, volume: 1, height: TRACK_DEFAULT_HEIGHT.video },
    { id: 'track-audio', kind: 'audio', name: 'Audio', locked: false, hidden: false, muted: false, volume: 1, height: TRACK_DEFAULT_HEIGHT.audio },
  ];
}

export function createEmptyProject(name: string, width: number, height: number, fps: number): Project {
  const now = Date.now();
  return {
    version: 1,
    id: newId(),
    name: name.trim() || 'Untitled Project',
    createdAt: now,
    updatedAt: now,
    settings: { width, height, fps, background: DEFAULT_BACKGROUND },
    tracks: makeDefaultTracks(),
    clips: [],
    media: [],
    exportSettings: makeDefaultExportSettings(),
  };
}

export function createProjectFromMedia(name: string, media: MediaItem[]): Project {
  const first = media.find((m) => m.kind === 'video') ?? media.find((m) => m.kind === 'image');
  let w = 1280;
  let h = 720;
  let fps = 30;
  if (first && first.width > 0 && first.height > 0) {
    w = Math.min(3840, Math.max(240, Math.round(first.width / 2) * 2));
    h = Math.min(2160, Math.max(240, Math.round(first.height / 2) * 2));
    if (first.kind === 'video' && first.fps >= 12 && first.fps <= 120) fps = Math.round(first.fps * 1000) / 1000;
  }
  return createEmptyProject(name, w, h, fps);
}

export function hardwareMatches(hardware: HardwarePref, supported: string[]): boolean {
  if (hardware === 'auto' || hardware === 'none') return true;
  return supported.some((s) => s.includes(hardware));
}

let idCounter = 0;
export function newId(): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  } catch {
    /* ignore */
  }
  idCounter += 1;
  return `id-${Date.now().toString(36)}-${idCounter.toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
}
