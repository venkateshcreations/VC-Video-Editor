import { invoke, convertFileSrc } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { open as openDialog, save as saveDialog } from '@tauri-apps/plugin-dialog';
import type {
  AppInfo,
  AutosaveItem,
  CacheUsage,
  ExportDone,
  ExportOutcome,
  ExportProgress,
  MediaInfo,
  Project,
} from '../types';

export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function assertTauri() {
  if (!isTauri()) {
    throw new Error('This action needs the VC-Video Editor desktop app.');
  }
}

export function fileUrl(path: string | null | undefined): string {
  if (!path) return '';
  if (!isTauri()) return path;
  return convertFileSrc(path);
}

/* ----------------------------- Media ----------------------------- */

export const probeMedia = (path: string): Promise<MediaInfo> => invoke('probe_media', { path });
export const generateThumbnail = (path: string, time = 0): Promise<string> => invoke('generate_thumbnail', { path, time });
export const generateWaveform = (path: string, buckets = 800): Promise<number[]> =>
  invoke('generate_waveform', { path, buckets });
export const generateProxy = (path: string): Promise<string> => invoke('generate_proxy', { path });
export const saveGeneratedPng = (data: string, category = 'overlays'): Promise<string> =>
  invoke('save_generated_png', { data, category });
export const extractFrame = (path: string, time: number): Promise<string> => invoke('extract_frame', { path, time });
export const generatedDir = (): Promise<string> => invoke('generated_dir');
export const extractAudio = (path: string, inPoint: number, duration: number, outPath: string): Promise<string> =>
  invoke('extract_audio', { path, inPoint, duration, outPath });
export const reverseClip = (path: string, inPoint: number, duration: number): Promise<string> =>
  invoke('reverse_clip', { path, inPoint, duration });
export const enhanceAudio = (path: string): Promise<string> =>
  invoke('enhance_audio', { path });
export const normalizeAudio = (path: string): Promise<string> =>
  invoke('normalize_audio', { path });
export const saveRecordedMedia = (name: string, bytes: number[]): Promise<string> =>
  invoke('save_recorded_media', { name, bytes });

export interface ExportRequestPayload {
  jobId: string;
  outputPath: string;
  format: string;
  codec: string;
  quality?: string | null;
  crf?: number | null;
  bitrateKbps?: number | null;
  preset?: string | null;
  hardware?: string | null;
  audioCodec?: string | null;
  audioBitrateKbps?: number | null;
  project: Project;
}

export const runExport = (req: ExportRequestPayload): Promise<ExportOutcome> => invoke('run_export', { req });
export const cancelExport = (jobId: string): Promise<boolean> => invoke('cancel_export', { jobId });
export const detectHardware = (): Promise<string[]> => invoke('detect_hardware');

export function onExportProgress(cb: (p: ExportProgress) => void): Promise<UnlistenFn> {
  return listen<ExportProgress>('export://progress', (e) => cb(e.payload));
}
export function onExportDone(cb: (p: ExportDone) => void): Promise<UnlistenFn> {
  return listen<ExportDone>('export://done', (e) => cb(e.payload));
}

/* ----------------------------- Project ----------------------------- */

export interface SaveProjectResult {
  path: string;
  savedAt: number;
  name: string;
}
export const saveProject = (path: string, project: Project): Promise<SaveProjectResult> =>
  invoke('save_project', { path, project });
export const loadProject = (path: string): Promise<{ path: string; project: Project }> => invoke('load_project', { path });
export const verifyMediaPaths = (paths: string[]): Promise<boolean[]> => invoke('verify_media_paths', { paths });
export const getSettings = (): Promise<Record<string, unknown>> => invoke('get_settings');
export const saveSettings = (settings: Record<string, unknown>): Promise<void> => invoke('save_settings', { settings });
export const getRecent = (): Promise<unknown[]> => invoke('get_recent');
export const setRecent = (items: unknown[]): Promise<void> => invoke('set_recent', { items });
export const autosaveProject = (project: Project): Promise<{ id: string; savedAt: number }> =>
  invoke('autosave_project', { project });
export const listAutosaves = (): Promise<AutosaveItem[]> => invoke('list_autosaves');
export const readAutosave = (id: string): Promise<{ id: string; name: string; savedAt: number; project: Project }> =>
  invoke('read_autosave', { id });
export const deleteAutosave = (id: string): Promise<void> => invoke('delete_autosave', { id });

/* ----------------------------- System ----------------------------- */

export const appInfo = (): Promise<AppInfo> => invoke('app_info');
export const cacheUsage = (): Promise<CacheUsage> => invoke('cache_usage');
export const clearCache = (): Promise<{ freedBytes: number; usage: CacheUsage }> => invoke('clear_cache');
export const revealPath = (path: string): Promise<void> => invoke('reveal_path', { path });
export const openPath = (path: string): Promise<void> => invoke('open_path', { path });
export const pathExists = (path: string): Promise<boolean> => invoke('path_exists', { path });

/* ----------------------------- Dialogs ----------------------------- */

export const MEDIA_EXTENSIONS = [
  'mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v', 'mpg', 'mpeg', 'wmv', 'flv', 'ts', '3gp', 'mts', 'm2ts',
  'mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg', 'opus', 'wma', 'aiff',
  'png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'tif', 'tiff',
];

export async function pickMediaFiles(): Promise<string[]> {
  assertTauri();
  const res = await openDialog({
    multiple: true,
    title: 'Import Media',
    filters: [
      { name: 'All supported media', extensions: MEDIA_EXTENSIONS },
      { name: 'Video', extensions: ['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v', 'mpg', 'mpeg', 'wmv', 'flv', 'ts', '3gp', 'mts', 'm2ts'] },
      { name: 'Audio', extensions: ['mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg', 'opus', 'wma', 'aiff'] },
      { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'tif', 'tiff'] },
    ],
  });
  if (!res) return [];
  return Array.isArray(res) ? res : [res];
}

export async function pickFile(title: string, extensions: string[]): Promise<string | null> {
  assertTauri();
  const res = await openDialog({
    multiple: false,
    title,
    filters: [{ name: extensions.map((e) => e.toUpperCase()).join(' / '), extensions }],
  });
  return typeof res === 'string' ? res : null;
}

export async function pickFolder(title = 'Choose Folder'): Promise<string | null> {
  assertTauri();
  const res = await openDialog({ directory: true, multiple: false, title });
  return typeof res === 'string' ? res : null;
}

export async function pickOpenProject(): Promise<string | null> {
  assertTauri();
  const res = await openDialog({
    multiple: false,
    title: 'Open Project',
    filters: [{ name: 'VC-Video Editor Project', extensions: ['vcproj'] }],
  });
  return typeof res === 'string' ? res : null;
}

export async function pickSaveProject(defaultPath: string): Promise<string | null> {
  assertTauri();
  const res = await saveDialog({
    title: 'Save Project',
    defaultPath,
    filters: [{ name: 'VC-Video Editor Project', extensions: ['vcproj'] }],
  });
  return typeof res === 'string' ? res : null;
}

export async function pickExportPath(defaultPath: string, ext: string, title = 'Export Video'): Promise<string | null> {
  assertTauri();
  const clean = ext.replace(/^\./, '');
  const res = await saveDialog({
    title,
    defaultPath,
    filters: [{ name: `${clean.toUpperCase()} Video`, extensions: [clean] }],
  });
  return typeof res === 'string' ? res : null;
}

/* ----------------------------- Window ----------------------------- */

export const appWindow = () => getCurrentWindow();
export async function winMinimize() {
  try {
    await appWindow().minimize();
  } catch {
    /* not in tauri */
  }
}
export async function winToggleMaximize() {
  try {
    await appWindow().toggleMaximize();
  } catch {
    /* ignore */
  }
}
export async function winClose() {
  try {
    await appWindow().close();
  } catch {
    /* ignore */
  }
}
export async function winIsMaximized(): Promise<boolean> {
  try {
    return await appWindow().isMaximized();
  } catch {
    return false;
  }
}
export async function onWinResized(cb: () => void): Promise<UnlistenFn | null> {
  try {
    return await appWindow().onResized(() => cb());
  } catch {
    return null;
  }
}
