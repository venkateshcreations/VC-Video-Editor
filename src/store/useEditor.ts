import { create } from 'zustand';
import type {
  AppInfo,
  AppSettings,
  AutosaveItem,
  CacheUsage,
  Clip,
  ClipKind,
  EffectType,
  ExportDone,
  ExportProgress,
  ExportSettings,
  KeyframeProperty,
  Marker,
  MediaItem,
  ModalState,
  Project,
  ProjectSettings,
  RecentItem,
  Toast,
  Track,
  TrackKind,
  TransitionType,
} from '../types';
import {
  AUDIO_BITRATE_OPTIONS,
  BASE_DURATION,
  DEFAULT_APP_SETTINGS,
  DEFAULT_EXPORT_SETTINGS,
  EFFECT_DEFS,
  MAX_TRACK_HEIGHT,
  MIN_TRACK_HEIGHT,
  QUALITY_OPTIONS,
  TEXT_PRESETS,
  TRACK_COLORS,
  TRACK_DEFAULT_HEIGHT,
  TRACK_KIND_LABEL,
  TRANSITION_DEFS,
  createClipDefaults,
  createEmptyProject,
  createProjectFromMedia,
  makeDefaultExportSettings,
  newId,
} from '../constants';
import {
  basenameNoExt,
  calcExportDimensions,
  calcExportFps,
  clamp,
  dirname,
  timeAgo,
  isEven,
  joinPath,
  normalizeCombo,
  pickTrackName,
  projectDuration,
  round,
  sanitizeFileName,
  snapTime,
  uid,
} from '../lib/utils';
import {
  MEDIA_EXTENSIONS,
  appInfo as appInfoApi,
  autosaveProject,
  cacheUsage,
  cancelExport,
  clearCache,
  deleteAutosave,
  detectHardware,
  enhanceAudio,
  fileUrl,
  generateThumbnail,
  generateWaveform,
  generateProxy,
  getRecent,
  getSettings,
  isTauri,
  listAutosaves,
  loadProject as loadProjectApi,
  normalizeAudio,
  onExportDone,
  onExportProgress,
  openPath,
  pathExists,
  pickExportPath,
  pickFile,
  pickMediaFiles,
  pickOpenProject,
  pickSaveProject,
  probeMedia,
  readAutosave,
  revealPath,
  reverseClip as reverseClipApi,
  runExport,
  saveGeneratedPng,
  saveProject as saveProjectApi,
  saveSettings,
  setRecent,
  verifyMediaPaths,
  extractFrame,
} from '../lib/tauri';
import { renderClipOverlayDataUrl } from '../lib/render';
import {
  normalizeAutosave,
  normalizeClip,
  normalizeExportSettings,
  normalizeMedia,
  normalizeProject,
  normalizeRecent,
  normalizeSettings,
  normalizeShapeData,
  normalizeTextData,
} from './normalize';

export type EditorScreen = 'home' | 'editor';
export type LeftTab =
  | 'media'
  | 'audio'
  | 'text'
  | 'transitions'
  | 'effects'
  | 'filters'
  | 'stickers'
  | 'assets';

export interface HistoryEntry {
  label: string;
  project: Project;
  selection: string[];
  time: number;
}

interface TxState {
  label: string;
  project: Project;
  selection: string[];
  time: number;
  dirty: boolean;
  savedAt: number | null;
  revision: number;
  changed: boolean;
}

interface ClipboardData {
  clips: Clip[];
  createdAt: number;
}

interface MutationFlags {
  history?: boolean;
  overlay?: boolean;
  autosave?: boolean;
  dirty?: boolean;
}

export interface EditorState {
  booted: boolean;
  appInfo: AppInfo | null;
  hardwareEncoders: string[];
  settings: AppSettings;
  recent: RecentItem[];
  autosaves: AutosaveItem[];
  screen: EditorScreen;
  project: Project | null;
  projectPath: string | null;
  dirty: boolean;
  lastSavedAt: number | null;
  lastAutosaveAt: number | null;
  autosaveId: string | null;
  autosaving: boolean;
  past: HistoryEntry[];
  future: HistoryEntry[];
  selection: string[];
  selectedTrackId: string | null;
  selectedMediaId: string | null;
  time: number;
  playing: boolean;
  previewVolume: number;
  previewMuted: boolean;
  previewOriginal: boolean;
  previewQuality: AppSettings['previewQuality'];
  previewFullscreen: boolean;
  pps: number;
  snap: boolean;
  timelineHeight: number;
  leftTab: LeftTab;
  thumbs: Record<string, string>;
  waveforms: Record<string, number[]>;
  importingCount: number;
  busyLabel: string | null;
  overlayPending: boolean;
  exporting: boolean;
  exportJobId: string | null;
  exportProgress: ExportProgress | null;
  exportDone: ExportDone | null;
  clipboard: ClipboardData | null;
  toasts: Toast[];
  modal: ModalState;
  cache: CacheUsage | null;

  boot: () => Promise<void>;
  setModal: (modal: ModalState) => void;
  toast: (type: Toast['type'], title: string, message?: string) => void;
  dismissToast: (id: string) => void;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  resetSettings: () => Promise<void>;
  refreshRecent: () => Promise<void>;
  refreshAutosaves: () => Promise<void>;
  refreshCache: () => Promise<void>;
  clearAppCache: () => Promise<void>;
  newProject: (name: string, width: number, height: number, fps: number) => void;
  requestNewProject: () => void;
  openProjectDialog: () => Promise<boolean>;
  requestOpenProject: () => void;
  openProjectPath: (path: string) => Promise<boolean>;
  importFromHome: (paths?: string[]) => Promise<void>;
  goHome: (force?: boolean) => void;
  recoverAutosave: (id: string) => Promise<void>;
  discardAutosave: (id: string) => Promise<void>;
  saveProject: (saveAs?: boolean) => Promise<boolean>;
  select: (ids: string[], additive?: boolean) => void;
  selectTrack: (id: string | null) => void;
  selectMedia: (id: string | null) => void;
  setLeftTab: (tab: LeftTab) => void;
  beginTx: (label: string) => void;
  endTx: () => void;
  cancelTx: () => void;
  undo: () => void;
  redo: () => void;
  setTime: (time: number) => void;
  setPlaying: (playing: boolean) => void;
  togglePlay: () => void;
  stepFrame: (direction: number) => void;
  setPps: (pps: number) => void;
  zoomTimeline: (factor: number) => void;
  setSnap: (snap: boolean) => void;
  setTimelineHeight: (height: number) => void;
  setPreviewQuality: (quality: AppSettings['previewQuality']) => void;
  setPreviewOriginal: (value: boolean) => void;
  setPreviewVolume: (volume: number) => void;
  setPreviewMuted: (muted: boolean) => void;
  setPreviewFullscreen: (value: boolean) => void;
  updateProjectName: (name: string) => void;
  updateProjectSettings: (patch: Partial<ProjectSettings>) => void;
  setExportSettings: (patch: Partial<ExportSettings>) => void;
  addMarker: (time?: number, label?: string, color?: string) => void;
  updateMarker: (id: string, patch: Partial<Marker>) => void;
  removeMarker: (id: string) => void;
  addTrack: (kind: TrackKind, name?: string) => string | null;
  updateTrack: (id: string, patch: Partial<Track>) => void;
  removeTrack: (id: string) => void;
  moveTrack: (id: string, direction: -1 | 1) => void;
  importMedia: (paths?: string[]) => Promise<MediaItem[]>;
  addMediaToTimeline: (mediaId: string, start?: number, trackId?: string) => string | null;
  removeMedia: (mediaId: string, removeClips?: boolean) => void;
  createProxy: (mediaId: string) => Promise<void>;
  relinkMedia: (mediaId: string, newPath?: string) => Promise<boolean>;
  checkMissingMedia: () => Promise<void>;
  updateClip: (id: string, patch: Partial<Clip>, label?: string) => void;
  updateClips: (patches: { id: string; patch: Partial<Clip> }[], label?: string) => void;
  applyTransitionAtCut: (leftClipId: string, rightClipId: string, type: TransitionType | null, duration?: number) => boolean;
  applyTransitionToAllCuts: (type: TransitionType, duration?: number) => number;
  applyEffectToClip: (clipId: string, type: EffectType) => boolean;
  toggleKeyframe: (clipId: string, prop: KeyframeProperty, value: number, localTime?: number) => void;
  clearKeyframes: (clipId: string, prop?: KeyframeProperty) => void;
  addTextPreset: (presetId: string, opts?: { start?: number; trackId?: string }) => string | null;
  addCustomText: () => string | null;
  addShapeClip: (
    data: Clip['shapeData'],
    kind: 'shape' | 'sticker',
    name: string,
    opts?: { start?: number; trackId?: string }
  ) => string | null;
  splitAtPlayhead: () => void;
  deleteSelection: (ripple?: boolean, confirmed?: boolean) => void;
  duplicateSelection: () => void;
  copySelection: () => void;
  pasteAtPlayhead: () => void;
  detachAudio: (clipId: string) => void;
  reverseClip: (clipId: string) => Promise<void>;
  freezeFrameClip: (clipId: string) => Promise<void>;
  enhanceClipAudio: (clipId: string) => Promise<void>;
  normalizeClipAudio: (clipId: string) => Promise<void>;
  importSubtitles: (cues: { start: number; end: number; text: string }[]) => number;
  flushOverlaysNow: () => Promise<void>;
  startExport: (range?: { start: number; end: number }) => Promise<void>;
  cancelCurrentExport: () => Promise<void>;
  dismissExportDone: () => void;
}

const clone = <T,>(value: T): T => {
  try {
    return structuredClone(value);
  } catch {
    return JSON.parse(JSON.stringify(value)) as T;
  }
};

let txState: TxState | null = null;
const overlayRendered = new Map<string, string>();
const overlayFailed = new Map<string, string>();
let editRevision = 0;
let saveInFlight = false;
let projectEpoch = 0;
let lastSavedSignature: string | null = null;
let overlayTimer: ReturnType<typeof setTimeout> | null = null;
let overlayRun: Promise<void> | null = null;
let overlayError: string | null = null;
let autosaveTimer: ReturnType<typeof setTimeout> | null = null;
let autosaveRunning = false;
let autosaveAgain = false;
let autosaveWarned = false;
const finishedJobs = new Set<string>();
const thumbJobs = new Map<string, Promise<void>>();
const waveJobs = new Map<string, Promise<void>>();
const proxyJobs = new Map<string, Promise<void>>();
const reverseJobs = new Map<string, Promise<void>>();
const freezeJobs = new Map<string, Promise<void>>();

function prepareRestoredProject(project: Project): Project {
  return normalizeProject(project);
}

function projectContentSignature(project: Project): string {
  const { updatedAt: _updatedAt, ...rest } = project;
  return JSON.stringify(rest);
}

function clearAutosaveTimer() {
  if (autosaveTimer) {
    clearTimeout(autosaveTimer);
    autosaveTimer = null;
  }
}

function clearMediaCaches() {
  thumbJobs.clear();
  waveJobs.clear();
  proxyJobs.clear();
  reverseJobs.clear();
  freezeJobs.clear();
  overlayFailed.clear();
  overlayRendered.clear();
}

function clearEditorTimers() {
  if (overlayTimer) {
    clearTimeout(overlayTimer);
    overlayTimer = null;
  }
  clearAutosaveTimer();
}

function pushHistory(past: HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  return [...past, entry].slice(-80);
}

function hasOverlayData(clip: Clip): boolean {
  return !!(clip.textData || clip.shapeData);
}

function overlaySignature(clip: Clip, width: number, height: number): string {
  return `${width}x${height}:${clip.overlayKind || ''}:${JSON.stringify(clip.textData || clip.shapeData || null)}`;
}

function overlayNeeded(clip: Clip, width: number, height: number): boolean {
  if (!hasOverlayData(clip)) return false;
  if (overlayFailed.get(clip.id) === overlaySignature(clip, width, height)) return false;
  if (!clip.textOverlayPath) return true;
  return overlayRendered.get(clip.id) !== overlaySignature(clip, width, height);
}

function pendingOverlayClip(project: Project | null): Clip | null {
  if (!project) return null;
  const { width, height } = project.settings;
  return project.clips.find((c) => overlayNeeded(c, width, height)) || null;
}

function seedOverlayCache(project: Project | null) {
  overlayRendered.clear();
  if (!project) return;
  const { width, height } = project.settings;
  for (const clip of project.clips) {
    if (hasOverlayData(clip) && clip.textOverlayPath) {
      overlayRendered.set(clip.id, overlaySignature(clip, width, height));
    }
  }
}

function applyMutation(
  mutator: (draft: Project) => void,
  label: string,
  flags: MutationFlags = {}
): boolean {
  const state = useEditor.getState();
  if (!state.project) return false;
  const draft = clone(state.project);
  const previous = state.project;
  mutator(draft);
  if (projectContentSignature(draft) === projectContentSignature(previous)) return false;
  draft.updatedAt = Date.now();

  if (txState) {
    txState.changed = true;
    useEditor.setState({
      project: draft,
      projectPath: draft.savedPath ?? state.projectPath,
      dirty: flags.dirty === false ? state.dirty : true,
    });
  } else {
    useEditor.setState((s) => ({
      project: draft,
      projectPath: draft.savedPath ?? s.projectPath,
      dirty: flags.dirty === false ? s.dirty : (flags.dirty ?? true),
      past:
        flags.history === false
          ? s.past
          : pushHistory(s.past, {
              label,
              project: clone(previous),
              selection: s.selection,
              time: s.time,
            }),
      future: flags.history === false ? s.future : [],
    }));
  }
  editRevision += 1;
  if (flags.overlay !== false) scheduleOverlayWork();
  if (flags.autosave !== false) scheduleAutosave();
  return true;
}

function setClipOverlayPath(clipId: string, path: string, epoch: number) {
  if (epoch !== projectEpoch) return;
  useEditor.setState((state) => {
    if (!state.project || state.exporting) return state;
    let changed = false;
    const clips = state.project.clips.map((clip) => {
      if (clip.id !== clipId || clip.textOverlayPath === path) return clip;
      changed = true;
      return { ...clip, textOverlayPath: path };
    });
    return changed ? { project: { ...state.project, clips } } : state;
  });
}

function overlayErrorIssue(clipId: string): string | null {
  const err = overlayFailed.get(clipId);
  if (!err) return null;
  const state = useEditor.getState();
  const clip = state.project?.clips.find((c) => c.id === clipId);
  return `"${clip?.name || 'Overlay'}" could not be rendered: ${err}`;
}

async function runOverlayWork(): Promise<void> {
  if (overlayRun) return overlayRun;
  overlayRun = (async () => {
    try {
      for (let guard = 0; guard < 80; guard += 1) {
        const state = useEditor.getState();
        const project = state.project;
        const clip = pendingOverlayClip(project);
        if (!clip || !project) break;
        const epoch = projectEpoch;
        const projectId = project.id;
        const { width, height } = project.settings;
        const signature = overlaySignature(clip, width, height);
        let data: string | null = null;
        try {
          data = renderClipOverlayDataUrl(clip, width, height);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          overlayFailed.set(clip.id, signature);
          overlayError = message;
          useEditor.getState().toast('error', 'Could not render overlay', message);
          break;
        }
        if (!data) {
          overlayRendered.set(clip.id, signature);
          continue;
        }
        try {
          const path = await saveGeneratedPng(data, 'overlays');
          if (epoch !== projectEpoch || useEditor.getState().project?.id !== projectId) return;
          overlayRendered.set(clip.id, signature);
          overlayFailed.delete(clip.id);
          overlayError = null;
          setClipOverlayPath(clip.id, path, epoch);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          overlayError = message;
          overlayFailed.set(clip.id, signature);
          useEditor.getState().toast('error', 'Could not render overlay', message);
          break;
        }
      }
    } finally {
      overlayRun = null;
    }
  })();
  return overlayRun;
}

function scheduleOverlayWork() {
  if (overlayTimer) clearTimeout(overlayTimer);
  const state = useEditor.getState();
  const pending = pendingOverlayClip(state.project);
  useEditor.setState({ overlayPending: !!pending });
  if (!pending) return;
  overlayTimer = setTimeout(() => {
    overlayTimer = null;
    void runOverlayWork().finally(() => {
      const latest = useEditor.getState();
      const more = pendingOverlayClip(latest.project);
      useEditor.setState({ overlayPending: !!more });
      if (more) scheduleOverlayWork();
    });
  }, 90);
}

async function flushOverlaysInternal(): Promise<void> {
  if (overlayTimer) {
    clearTimeout(overlayTimer);
    overlayTimer = null;
  }
  for (let guard = 0; guard < 40; guard += 1) {
    if (overlayRun) {
      await overlayRun;
      continue;
    }
    const pending = pendingOverlayClip(useEditor.getState().project);
    useEditor.setState({ overlayPending: !!pending });
    if (!pending) break;
    await runOverlayWork();
  }
}

function scheduleAutosave() {
  clearAutosaveTimer();
  const state = useEditor.getState();
  if (
    state.screen !== 'editor' ||
    !state.project ||
    !state.dirty ||
    state.exporting ||
    state.settings.autosaveIntervalSec <= 0
  ) {
    return;
  }
  const delay = Math.max(2500, state.settings.autosaveIntervalSec * 1000);
  autosaveTimer = setTimeout(() => {
    autosaveTimer = null;
    void performAutosave();
  }, delay);
}

async function performAutosave() {
  const state = useEditor.getState();
  if (
    state.screen !== 'editor' ||
    !state.project ||
    !state.dirty ||
    state.exporting ||
    state.settings.autosaveIntervalSec <= 0
  ) {
    return;
  }
  if (!isTauri()) return;
  if (autosaveRunning) {
    autosaveAgain = true;
    return;
  }
  autosaveRunning = true;
  autosaveAgain = false;
  const epoch = projectEpoch;
  const projectId = state.project.id;
  const revision = editRevision;
  useEditor.setState({ autosaving: true });
  try {
    await flushOverlaysInternal();
    const latest = useEditor.getState();
    if (epoch !== projectEpoch || !latest.project || latest.project.id !== projectId || !latest.dirty) {
      return;
    }
    const snapshot = clone(latest.project);
    const res = await autosaveProject(snapshot);
    const after = useEditor.getState();
    if (epoch === projectEpoch && after.project?.id === projectId) {
      const previousId = after.autosaveId;
      useEditor.setState({
        autosaveId: res.id,
        lastAutosaveAt: res.savedAt,
      });
      if (previousId && previousId !== res.id) {
        void deleteAutosave(previousId).catch(() => undefined);
      }
      if (editRevision !== revision) autosaveAgain = true;
    } else if (epoch === projectEpoch) {
      void deleteAutosave(res.id).catch(() => undefined);
    }
    await useEditor.getState().refreshAutosaves();
    autosaveWarned = false;
  } catch (error) {
    if (!autosaveWarned) {
      autosaveWarned = true;
      useEditor
        .getState()
        .toast(
          'warning',
          'Autosave could not be written',
          error instanceof Error ? error.message : String(error)
        );
    }
  } finally {
    autosaveRunning = false;
    useEditor.setState({ autosaving: false });
    if (autosaveAgain) {
      autosaveAgain = false;
      scheduleAutosave();
    }
  }
}

function recordRecent(project: Project, path: string, savedAt: number) {
  const state = useEditor.getState();
  const poster = (() => {
    for (const clip of project.clips) {
      if (clip.mediaId && state.thumbs[clip.mediaId]) return state.thumbs[clip.mediaId];
    }
    for (const media of project.media) {
      if (state.thumbs[media.id]) return state.thumbs[media.id];
    }
    return undefined;
  })();
  const item: RecentItem = {
    path,
    name: project.name,
    savedAt,
    updatedAt: project.updatedAt,
    clipCount: project.clips.length,
    duration: projectDuration(project),
    width: project.settings.width,
    height: project.settings.height,
    fps: project.settings.fps,
    ...(poster ? { poster } : {}),
  };
  const next = [item, ...state.recent.filter((r) => r.path.toLowerCase() !== path.toLowerCase())].slice(0, 24);
  useEditor.setState({ recent: next });
  if (isTauri()) {
    void setRecent(next).catch(() => undefined);
  }
}

function resetEditorState(project: Project, path: string | null, dirty: boolean, savedAt: number | null) {
  const settings = useEditor.getState().settings;
  projectEpoch += 1;
  editRevision += 1;
  lastSavedSignature = null;
  clearEditorTimers();
  clearMediaCaches();
  seedOverlayCache(project);
  useEditor.setState({
    screen: 'editor',
    project,
    projectPath: path,
    dirty,
    lastSavedAt: savedAt,
    lastAutosaveAt: null,
    autosaveId: null,
    autosaving: false,
    past: [],
    future: [],
    selection: [],
    selectedTrackId: project.tracks[0]?.id ?? null,
    selectedMediaId: null,
    time: 0,
    playing: false,
    previewQuality: settings.previewQuality,
    previewOriginal: false,
    previewFullscreen: false,
    pps: 80,
    snap: true,
    timelineHeight: 286,
    leftTab: 'media',
    clipboard: null,
    modal: null,
    exporting: false,
    exportJobId: null,
    exportProgress: null,
    exportDone: null,
    thumbs: {},
    waveforms: {},
    busyLabel: null,
    importingCount: 0,
  });
  scheduleOverlayWork();
}

function shouldAutoProxy(media: MediaItem, settings: AppSettings): boolean {
  if (media.kind !== 'video' || media.proxyPath) return false;
  if (settings.proxyMode === 'always' || settings.previewQuality === 'proxy') return true;
  return settings.proxyMode === 'auto' && !media.webPlayable;
}

function hydrateMediaCaches(project: Project, opts: { missingOnly?: boolean } = {}) {
  if (!isTauri() || !project) return;
  const epoch = projectEpoch;
  const projectId = project.id;
  for (const media of project.media) {
    if (media.missing) continue;
    const key = `${projectId}:${media.id}`;
    if (media.kind === 'video' || media.kind === 'image') {
      if (!thumbJobs.has(key)) {
        const job = (async () => {
          try {
            const time = media.kind === 'video' ? Math.min(1, Math.max(0, media.duration * 0.1)) : 0;
            const path = await generateThumbnail(media.path, time);
            if (epoch !== projectEpoch) return;
            if (!useEditor.getState().project?.media.some((m) => m.id === media.id)) return;
            useEditor.setState((s) => ({ thumbs: { ...s.thumbs, [media.id]: path } }));
          } catch {
            /* thumbnail is best effort */
          } finally {
            thumbJobs.delete(key);
          }
        })();
        thumbJobs.set(key, job);
        void job;
      }
    }
    if (media.kind === 'audio' || media.hasAudio) {
      if (!waveJobs.has(key)) {
        const job = (async () => {
          try {
            const buckets = media.kind === 'audio' ? 600 : 300;
            const arr = await generateWaveform(media.path, buckets);
            if (epoch !== projectEpoch) return;
            if (!useEditor.getState().project?.media.some((m) => m.id === media.id)) return;
            useEditor.setState((s) => ({ waveforms: { ...s.waveforms, [media.id]: arr } }));
          } catch {
            /* waveform is best effort */
          } finally {
            waveJobs.delete(key);
          }
        })();
        waveJobs.set(key, job);
        void job;
      }
    }
    if (shouldAutoProxy(media, useEditor.getState().settings)) {
      void useEditor.getState().createProxy(media.id);
    }
  }
  void opts;
}

async function recoverMissingInPlace(project: Project): Promise<Project> {
  if (!isTauri() || project.media.length === 0) return project;
  try {
    const checks = await verifyMediaPaths(project.media.map((m) => m.path));
    return {
      ...project,
      media: project.media.map((m, i) => ({ ...m, missing: !checks[i] })),
    };
  } catch {
    return project;
  }
}

async function markMissing(project: Project): Promise<Project> {
  if (!isTauri() || project.media.length === 0) return project;
  try {
    const checks = await verifyMediaPaths(project.media.map((m) => m.path));
    const missing = new Map<string, boolean>();
    project.media.forEach((m, i) => missing.set(m.id, !checks[i]));
    return {
      ...project,
      media: project.media.map((m) => ({ ...m, missing: missing.get(m.id) || false })),
    };
  } catch {
    return project;
  }
}

function makeMediaItem(info: unknown, fallbackName = 'Media'): MediaItem | null {
  const item = normalizeMedia({ ...(info as Record<string, unknown>), id: newId(), proxyPath: null, missing: false });
  if (!item) return null;
  if (!item.name) item.name = fallbackName;
  return item;
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (;;) {
      const i = cursor;
      cursor += 1;
      if (i >= items.length) return;
      out[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return out;
}

function fitClipToMedia(clip: Clip, media: MediaItem | null): Clip {
  const next = clone(clip);
  if (media && (clip.kind === 'video' || clip.kind === 'audio') && media.duration > 0) {
    const sourceAvail = Math.max(0, media.duration - next.inPoint);
    if (next.speed > 0) next.duration = clamp(next.duration, 0.02, Math.max(0.02, sourceAvail / next.speed));
    next.inPoint = clamp(next.inPoint, 0, Math.max(0, media.duration - 0.001));
  }
  next.fadeIn = clamp(next.fadeIn, 0, next.duration);
  next.fadeOut = clamp(next.fadeOut, 0, next.duration);
  next.audioFadeIn = clamp(next.audioFadeIn, 0, next.duration);
  next.audioFadeOut = clamp(next.audioFadeOut, 0, next.duration);
  return next;
}

function compatibleClipKind(track: Track, media: MediaItem): ClipKind | null {
  if (track.kind === 'audio') {
    return media.kind === 'audio' || media.hasAudio ? 'audio' : null;
  }
  if (track.kind === 'video') {
    if (media.kind === 'video') return 'video';
    if (media.kind === 'image') return 'image';
  }
  return null;
}

function pickCompatibleTrack(project: Project, media: MediaItem, preferredId?: string): Track | null {
  if (preferredId) {
    const preferred = project.tracks.find((t) => t.id === preferredId);
    if (preferred) return preferred;
  }
  const order: TrackKind[] = media.kind === 'audio' ? ['audio'] : ['video'];
  for (const kind of order) {
    const found = project.tracks.find((t) => t.kind === kind && !t.locked);
    if (found) return found;
  }
  return null;
}

function trackInsertIndex(tracks: Track[], kind: TrackKind): number {
  const rank: Record<TrackKind, number> = { text: 0, overlay: 1, video: 2, audio: 3 };
  const target = rank[kind];
  const idx = tracks.findIndex((t) => rank[t.kind] >= target);
  return idx === -1 ? tracks.length : idx;
}

function ensureTrackInDraft(project: Project, kind: TrackKind, preferredId?: string): Track {
  if (preferredId) {
    const preferred = project.tracks.find((t) => t.id === preferredId);
    if (preferred) return preferred;
  }
  const existing = project.tracks.find((t) => t.kind === kind && !t.locked);
  if (existing) return existing;
  const track: Track = {
    id: newId(),
    kind,
    name: pickTrackName(project.tracks, kind),
    locked: false,
    hidden: false,
    muted: false,
    volume: 1,
    height: TRACK_DEFAULT_HEIGHT[kind],
  };
  project.tracks.splice(trackInsertIndex(project.tracks, kind), 0, track);
  return track;
}

function snapTargets(project: Project, exclude: Set<string>, playhead: number): number[] {
  const targets = [0, Math.max(0, projectDuration(project)), playhead];
  for (const clip of project.clips) {
    if (exclude.has(clip.id)) continue;
    targets.push(clip.start, clip.start + clip.duration);
  }
  return targets;
}

function exportIssue(project: Project): string | null {
  if (project.clips.length === 0) return 'Add at least one clip to the timeline before exporting.';
  for (const clip of project.clips) {
    const track = project.tracks.find((t) => t.id === clip.trackId);
    if (!track) return 'A clip is attached to a missing track. Reopen the project and try again.';
    if (clip.kind === 'video' || clip.kind === 'image' || clip.kind === 'audio') {
      const media = project.media.find((m) => m.id === clip.mediaId);
      if (!media) return `"${clip.name}" has no source media. Relink the file before exporting.`;
      if (media.missing) return `"${media.name}" is missing from disk. Relink it before exporting.`;
      if (clip.kind === 'audio' && !media.hasAudio) {
        return `"${clip.name}" has no audio stream to export.`;
      }
    }
    if (clip.kind === 'text') {
      if (!hasOverlayData(clip)) return `"${clip.name}" has no text or shape data.`;
      const failed = overlayErrorIssue(clip.id);
      if (failed) return failed;
      if (!clip.textOverlayPath) return `"${clip.name}" is still being prepared. Try again in a moment.`;
    }
  }
  return null;
}

function defaultProjectFile(project: Project): string {
  const base = sanitizeFileName(project.name || 'Untitled Project');
  return `${base}.vcproj`;
}

function updateRecentMissing(items: RecentItem[], checks: boolean[]): RecentItem[] {
  return items.map((item, i) => ({ ...item, missing: !checks[i] }));
}

function mediaForClip(project: Project, clip: Clip): MediaItem | null {
  return clip.mediaId ? project.media.find((m) => m.id === clip.mediaId) || null : null;
}

function trackForClip(project: Project, clip: Clip): Track | null {
  return project.tracks.find((t) => t.id === clip.trackId) || null;
}

function trackKindForClip(clip: Clip): TrackKind {
  if (clip.kind === 'text') return 'text';
  if (clip.kind === 'audio') return 'audio';
  return 'video';
}

function fallbackTrackInDraft(project: Project, kind: TrackKind): Track {
  const existing = project.tracks.find((t) => t.kind === kind && !t.locked);
  if (existing) return existing;
  return ensureTrackInDraft(project, kind);
}

function normalizeClipsInDraft(project: Project): void {
  for (const track of project.tracks) {
    track.locked = !!track.locked;
    track.hidden = !!track.hidden;
    track.muted = !!track.muted;
  }
  const mediaMap = new Map(project.media.map((m) => [m.id, m]));
  project.clips = project.clips.map((clip) => {
    const track = project.tracks.find((t) => t.id === clip.trackId) || project.tracks[0];
    const normalized = normalizeClip(clip, track ? track.id : '');
    if (!track) return normalized;
    const media = clip.mediaId ? mediaMap.get(clip.mediaId) || null : null;
    return fitClipToMedia(normalized, media);
  });
}

function makeOverlayClip(
  project: Project,
  kind: 'text' | 'shape' | 'sticker',
  name: string,
  textData: ReturnType<typeof normalizeTextData> | undefined,
  shapeData: ReturnType<typeof normalizeShapeData> | undefined,
  duration: number,
  trackKind: TrackKind,
  start?: number,
  trackId?: string
): Clip {
  const preferred = trackId ? project.tracks.find((t) => t.id === trackId && !t.locked) : null;
  const track = preferred || project.tracks.find((t) => t.kind === trackKind && !t.locked) || ensureTrackInDraft(project, trackKind);
  const at = start !== undefined ? round(Math.max(0, start), 6) : clamp(useEditor.getState().time, 0, Math.max(0, projectDuration(project)));
  const base = createClipDefaults('text');
  const raw: Partial<Clip> = {
    ...base,
    id: newId(),
    trackId: track.id,
    kind: 'text',
    name,
    start: at,
    duration,
    inPoint: 0,
    speed: 1,
    muted: true,
    volume: 0,
    overlayKind: kind,
    textData,
    shapeData,
    textOverlayPath: null,
  };
  return normalizeClip(raw, track.id);
}

function getGeneratedMediaDraft(
  project: Project,
  info: unknown,
  displayName: string,
  id?: string
): MediaItem | null {
  const raw = info as Record<string, unknown>;
  const path = typeof raw?.path === 'string' ? raw.path : '';
  const existing = path
    ? project.media.find((m) => m.path.toLowerCase() === path.toLowerCase())
    : null;
  if (existing) return existing;
  const item = normalizeMedia({
    ...raw,
    id: id || newId(),
    name: displayName,
    proxyPath: null,
    missing: false,
  });
  if (!item) return null;
  if (!item.name) item.name = displayName;
  return item;
}

function mediaKindFromInfo(info: unknown): MediaItem['kind'] {
  const raw = String((info as Record<string, unknown>)?.kind || '');
  if (raw === 'audio' || raw === 'image') return raw;
  return 'video';
}

async function probeOne(path: string): Promise<MediaItem | null> {
  try {
    const info = await probeMedia(path);
    return makeMediaItem({ ...info, path }, basenameNoExt(path) || 'Media');
  } catch {
    return null;
  }
}

function trackAcceptsClip(track: Track, clip: Clip): boolean {
  if (clip.kind === 'audio') return track.kind === 'audio';
  if (clip.kind === 'text') return track.kind === 'text' || track.kind === 'overlay';
  return track.kind === 'video';
}

function mergeClipPatchInDraft(draft: Project, id: string, patch: Partial<Clip>): boolean {
  const index = draft.clips.findIndex((c) => c.id === id);
  if (index < 0) return false;
  const existing = draft.clips[index];
  const sourceTrack = draft.tracks.find((t) => t.id === existing.trackId);
  if (sourceTrack?.locked) return false;
  let targetTrack = sourceTrack || null;
  if (patch.trackId !== undefined && patch.trackId !== existing.trackId) {
    const candidate = draft.tracks.find((t) => t.id === patch.trackId);
    if (!candidate || candidate.locked || !trackAcceptsClip(candidate, existing)) return false;
    targetTrack = candidate;
  }
  const raw: Record<string, unknown> = {
    ...existing,
    ...patch,
    id: existing.id,
    trackId: targetTrack?.id || existing.trackId,
    kind: existing.kind,
    mediaId: existing.mediaId,
  };
  if (patch.transform && existing.transform) raw.transform = { ...existing.transform, ...patch.transform };
  if (patch.crop && existing.crop) raw.crop = { ...existing.crop, ...patch.crop };
  if (patch.color && existing.color) raw.color = { ...existing.color, ...patch.color };
  if (patch.textData !== undefined && patch.textData && existing.textData) {
    const td = patch.textData as Partial<NonNullable<Clip['textData']>>;
    const bg = { ...existing.textData.background, ...(td.background || {}) };
    const outline = { ...existing.textData.outline, ...(td.outline || {}) };
    const shadow = { ...existing.textData.shadow, ...(td.shadow || {}) };
    const accent = { ...existing.textData.accent, ...(td.accent || {}) };
    raw.textData = { ...existing.textData, ...patch.textData, background: bg, outline, shadow, accent };
  }
  if (patch.shapeData !== undefined && patch.shapeData && existing.shapeData) {
    raw.shapeData = { ...existing.shapeData, ...patch.shapeData };
  }
  let next = normalizeClip(raw, targetTrack?.id || existing.trackId);
  const overlayChanged =
    JSON.stringify(next.textData ?? null) !== JSON.stringify(existing.textData ?? null) ||
    JSON.stringify(next.shapeData ?? null) !== JSON.stringify(existing.shapeData ?? null) ||
    (next.overlayKind || '') !== (existing.overlayKind || '');
  if (overlayChanged && patch.textOverlayPath === undefined) {
    next.textOverlayPath = null;
    overlayRendered.delete(existing.id);
    overlayFailed.delete(existing.id);
  }
  next = fitClipToMedia(next, next.mediaId ? draft.media.find((m) => m.id === next.mediaId) || null : null);
  draft.clips[index] = next;
  return true;
}

const CUT_EPS = 0.0015;

function isVisualCutClip(clip: Clip): boolean {
  return clip.kind === 'video' || clip.kind === 'image' || clip.kind === 'text';
}

function orderedTrackClips(project: Project, trackId: string): Clip[] {
  return project.clips
    .filter((c) => c.trackId === trackId)
    .sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
}

function repairCutOverlapAfterClearingTransitionIn(draft: Project, clip: Clip): void {
  const ordered = orderedTrackClips(draft, clip.trackId);
  const idx = ordered.findIndex((c) => c.id === clip.id);
  if (idx <= 0) return;
  const left = ordered[idx - 1];
  const leftEnd = round(left.start + left.duration, 6);
  const overlap = round(leftEnd - clip.start, 6);
  if (overlap <= 0.0005) return;
  const oldStart = clip.start;
  clip.start = leftEnd;
  for (const other of draft.clips) {
    if (other.id === clip.id || other.id === left.id || other.trackId !== clip.trackId) continue;
    if (other.start >= oldStart - 0.0005) other.start = round(other.start + overlap, 6);
  }
}

function cutTransitionDuration(left: Clip, right: Clip, wanted?: number): number {
  const raw = wanted !== undefined && Number.isFinite(wanted) ? wanted : 0.5;
  return round(Math.max(0.05, Math.min(raw, 10, left.duration, right.duration)), 6);
}

let exportUnlisten: (() => void) | null = null;

export function bindExportEvents(): () => void {
  if (!isTauri()) return () => undefined;
  exportUnlisten?.();
  let disposed = false;
  const cleanups: Array<() => void> = [];
  void onExportProgress((p) => {
    const state = useEditor.getState();
    if (state.exportJobId && p.jobId !== state.exportJobId) return;
    useEditor.setState({ exportProgress: p, exporting: true });
  }).then((un) => {
    if (disposed) un();
    else cleanups.push(un);
  });
  void onExportDone((done) => {
    finishExport(done);
  }).then((un) => {
    if (disposed) un();
    else cleanups.push(un);
  });
  exportUnlisten = () => {
    disposed = true;
    cleanups.forEach((un) => un());
    cleanups.length = 0;
    exportUnlisten = null;
  };
  return exportUnlisten;
}

function finishExport(done: ExportDone) {
  if (finishedJobs.has(done.jobId)) return;
  const state = useEditor.getState();
  if (state.exportJobId && state.exportJobId !== done.jobId) return;
  finishedJobs.add(done.jobId);
  useEditor.setState({
    exporting: false,
    exportJobId: null,
    exportProgress: null,
    exportDone: done,
  });
  if (done.success) {
    state.toast('success', 'Export complete', `Saved to ${done.outputPath}`);
    if (state.settings.revealAfterExport) {
      void revealPath(done.outputPath).catch(() => undefined);
    }
  } else if (done.cancelled) {
    state.toast('info', 'Export cancelled', 'The partial file was removed.');
  } else {
    state.toast('error', 'Export failed', done.error || 'The encoder stopped unexpectedly.');
  }
}

export const useEditor = create<EditorState>()((set, get) => ({
  booted: false,
  appInfo: null,
  hardwareEncoders: [],
  settings: normalizeSettings(DEFAULT_APP_SETTINGS),
  recent: [],
  autosaves: [],
  screen: 'home',
  project: null,
  projectPath: null,
  dirty: false,
  lastSavedAt: null,
  lastAutosaveAt: null,
  autosaveId: null,
  autosaving: false,
  past: [],
  future: [],
  selection: [],
  selectedTrackId: null,
  selectedMediaId: null,
  time: 0,
  playing: false,
  previewVolume: 1,
  previewMuted: false,
  previewOriginal: false,
  previewQuality: 'auto',
  previewFullscreen: false,
  pps: 80,
  snap: true,
  timelineHeight: 286,
  leftTab: 'media',
  thumbs: {},
  waveforms: {},
  importingCount: 0,
  busyLabel: null,
  overlayPending: false,
  exporting: false,
  exportJobId: null,
  exportProgress: null,
  exportDone: null,
  clipboard: null,
  toasts: [],
  modal: null,
  cache: null,

  boot: async () => {
    if (get().booted) return;
    if (!isTauri()) {
      const settings = normalizeSettings(DEFAULT_APP_SETTINGS);
      set({
        booted: true,
        settings,
        previewQuality: settings.previewQuality,
        screen: 'home',
        appInfo: null,
      });
      return;
    }
    const results = await Promise.allSettled([
      getSettings(),
      appInfoApi(),
      getRecent(),
      listAutosaves(),
      detectHardware(),
    ]);
    const rawSettings = results[0].status === 'fulfilled' ? results[0].value : {};
    const info = results[1].status === 'fulfilled' ? results[1].value : null;
    const rawRecent = results[2].status === 'fulfilled' ? results[2].value : [];
    const rawAutosaves = results[3].status === 'fulfilled' ? results[3].value : [];
    const hardware = results[4].status === 'fulfilled' ? results[4].value : [];
    const settings = normalizeSettings({ ...DEFAULT_APP_SETTINGS, ...rawSettings });
    let recent = (rawRecent as unknown[]).map(normalizeRecent).filter(Boolean) as RecentItem[];
    if (recent.length) {
      try {
        const checks = await verifyMediaPaths(recent.map((r) => r.path));
        recent = updateRecentMissing(recent, checks);
      } catch {
        /* leave unknown */
      }
    }
    const autosaves = (rawAutosaves as unknown[]).map(normalizeAutosave).filter(Boolean) as AutosaveItem[];
    set({
      booted: true,
      settings,
      appInfo: info as AppInfo | null,
      recent,
      autosaves,
      hardwareEncoders: Array.isArray(hardware) ? (hardware as string[]) : [],
      previewQuality: settings.previewQuality,
      screen: 'home',
    });
    bindExportEvents();
  },

  setModal: (modal) => set({ modal }),

  toast: (type, title, message) => {
    const id = newId();
    const toast: Toast = { id, type, title, ...(message ? { message } : {}) };
    set((s) => ({ toasts: [...s.toasts.slice(-4), toast] }));
    setTimeout(() => get().dismissToast(id), type === 'error' ? 7000 : 4500);
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  updateSettings: async (patch) => {
    const merged = normalizeSettings({ ...get().settings, ...patch });
    set({ settings: merged, previewQuality: merged.previewQuality });
    if (isTauri()) {
      try {
        await saveSettings(merged as unknown as Record<string, unknown>);
      } catch (error) {
        get().toast('error', 'Settings could not be saved', error instanceof Error ? error.message : String(error));
      }
    }
    scheduleAutosave();
  },

  resetSettings: async () => {
    const fresh = normalizeSettings(DEFAULT_APP_SETTINGS);
    set({ settings: fresh, previewQuality: fresh.previewQuality });
    if (isTauri()) {
      try {
        await saveSettings(fresh as unknown as Record<string, unknown>);
      } catch (error) {
        get().toast('error', 'Settings could not be saved', error instanceof Error ? error.message : String(error));
      }
    }
    get().toast('success', 'Preferences reset', 'Every setting is back to its default.');
  },

  refreshRecent: async () => {
    if (!isTauri()) return;
    try {
      const raw = await getRecent();
      let recent = (raw as unknown[]).map(normalizeRecent).filter(Boolean) as RecentItem[];
      if (recent.length) {
        const checks = await verifyMediaPaths(recent.map((r) => r.path));
        recent = updateRecentMissing(recent, checks);
      }
      set({ recent });
    } catch {
      /* non-fatal */
    }
  },

  refreshAutosaves: async () => {
    if (!isTauri()) return;
    try {
      const raw = await listAutosaves();
      const autosaves = (raw as unknown[]).map(normalizeAutosave).filter(Boolean) as AutosaveItem[];
      set({ autosaves });
    } catch {
      /* non-fatal */
    }
  },

  refreshCache: async () => {
    if (!isTauri()) return;
    try {
      const cache = await cacheUsage();
      set({ cache: cache as CacheUsage });
    } catch {
      /* non-fatal */
    }
  },

  clearAppCache: async () => {
    if (!isTauri()) return;
    try {
      const res = await clearCache();
      set({ cache: res.usage as CacheUsage });
      get().toast('success', 'Cache cleared', 'Thumbnails, waveforms, proxies and temporary files were removed.');
    } catch (error) {
      get().toast('error', 'Could not clear cache', error instanceof Error ? error.message : String(error));
    }
  },

  newProject: (name, width, height, fps) => {
    if (get().exporting) {
      get().toast('warning', 'Export in progress', 'Wait for the export to finish or cancel it first.');
      return;
    }
    const safeWidth = clamp(isEven(Math.round(width || 1920)), 64, 7680);
    const safeHeight = clamp(isEven(Math.round(height || 1080)), 64, 7680);
    const safeFps = clamp(round(fps || 30, 3), 1, 240);
    const project = createEmptyProject(name.trim() || 'Untitled Project', safeWidth, safeHeight, safeFps);
    resetEditorState(project, null, false, null);
    void get()
      .updateSettings({ lastNewProject: { width: safeWidth, height: safeHeight, fps: safeFps } })
      .catch(() => undefined);
    get().toast('success', 'Project created', `${project.name} · ${safeWidth}×${safeHeight} @ ${safeFps} fps`);
  },

  requestNewProject: () => {
    const state = get();
    if (state.screen === 'home') {
      set({ modal: { type: 'new' } });
      return;
    }
    if (state.exporting) {
      state.toast('warning', 'Export in progress', 'Wait for the export to finish or cancel it first.');
      return;
    }
    if (state.dirty && state.project) {
      set({
        modal: {
          type: 'confirm',
          title: 'Start a new project?',
          message: `Unsaved changes in "${state.project.name}" will be discarded. Autosave may still be available from Home.`,
          confirmLabel: 'Discard & Continue',
          danger: true,
          onConfirm: () => set({ modal: { type: 'new' } }),
        },
      });
      return;
    }
    set({ modal: { type: 'new' } });
  },

  openProjectDialog: async () => {
    if (get().exporting) {
      get().toast('warning', 'Export in progress', 'Wait for the export to finish or cancel it first.');
      return false;
    }
    if (!isTauri()) {
      get().toast('warning', 'Desktop app required', 'Projects open from disk in the VC-Video Editor desktop app.');
      return false;
    }
    let path: string | null = null;
    try {
      path = await pickOpenProject();
    } catch (error) {
      get().toast('error', 'Could not open file picker', error instanceof Error ? error.message : String(error));
      return false;
    }
    if (!path) return false;
    return get().openProjectPath(path);
  },

  requestOpenProject: () => {
    const state = get();
    if (state.exporting) {
      state.toast('warning', 'Export in progress', 'Wait for the export to finish or cancel it first.');
      return;
    }
    if (state.screen === 'editor' && state.dirty && state.project) {
      set({
        modal: {
          type: 'confirm',
          title: 'Open another project?',
          message: `Unsaved changes in "${state.project.name}" will be discarded. Save first if you want to keep them.`,
          confirmLabel: 'Discard & Open',
          danger: true,
          onConfirm: () => {
            void get().openProjectDialog();
          },
        },
      });
      return;
    }
    void get().openProjectDialog();
  },

  openProjectPath: async (path) => {
    if (get().exporting) {
      get().toast('warning', 'Export in progress', 'Wait for the export to finish or cancel it first.');
      return false;
    }
    try {
      const loaded = await loadProjectApi(path);
      let project = normalizeProject(loaded.project);
      project = await recoverMissingInPlace(project);
      const savedPath = loaded.path || path;
      project.savedPath = savedPath;
      project.savedAt = project.savedAt || Date.now();
      resetEditorState(project, savedPath, false, project.savedAt || Date.now());
      lastSavedSignature = projectContentSignature(useEditor.getState().project!);
      hydrateMediaCaches(project);
      void get().refreshRecent();
      if (!isTauri()) return true;
      const missingCount = project.media.filter((m) => m.missing).length;
      if (missingCount > 0) {
        get().toast('warning', 'Project opened with missing media', `${missingCount} file(s) need to be relinked.`);
      } else {
        get().toast('success', 'Project opened', project.name);
      }
      return true;
    } catch (error) {
      get().toast('error', 'Could not open project', error instanceof Error ? error.message : String(error));
      return false;
    }
  },

  importFromHome: async (droppedPaths) => {
    const state = get();
    if (state.exporting) {
      state.toast('warning', 'Export in progress', 'Wait for the export to finish or cancel it first.');
      return;
    }
    let paths: string[] = droppedPaths && droppedPaths.length ? [...droppedPaths] : [];
    if (!paths.length) {
      try {
        paths = await pickMediaFiles();
      } catch (error) {
        state.toast('error', 'Could not open file picker', error instanceof Error ? error.message : String(error));
        return;
      }
    }
    if (!paths.length) return;
    const seen = new Set<string>();
    const valid = paths.filter((p) => {
      const ext = p.split('.').pop()?.toLowerCase() || '';
      if (!MEDIA_EXTENSIONS.includes(ext)) return false;
      const key = p.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (!valid.length) {
      state.toast('error', 'No supported media', 'Choose video, audio, or image files supported by the editor.');
      return;
    }
    set({ importingCount: valid.length });
    try {
      const results = await mapLimit(valid, 4, async (path) => {
        const item = await probeOne(path);
        set((s) => ({ importingCount: Math.max(0, s.importingCount - 1) }));
        return item;
      });
      const items = results.filter(Boolean) as MediaItem[];
      if (!items.length) {
        state.toast('error', 'Import failed', 'None of the selected files could be read.');
        return;
      }
      const name = items.length === 1 ? items[0].name : `${items[0].name} and ${items.length - 1} more`;
      const project = createProjectFromMedia(name, items);
      project.media = items;
      const now = Date.now();
      const videoTrack = project.tracks.find((t) => t.kind === 'video') || project.tracks[0];
      const audioTrack = project.tracks.find((t) => t.kind === 'audio') || videoTrack;
      let videoCursor = 0;
      let audioCursor = 0;
      for (const media of items) {
        const isAudio = media.kind === 'audio';
        const kind: ClipKind = media.kind === 'image' ? 'image' : isAudio ? 'audio' : 'video';
        const track = isAudio ? audioTrack : videoTrack;
        const start = isAudio ? audioCursor : videoCursor;
        const duration =
          media.kind === 'image'
            ? BASE_DURATION.image
            : Math.max(0.05, media.duration || BASE_DURATION[media.kind as 'video' | 'audio']);
        const clip = normalizeClip(
          {
            ...createClipDefaults(kind),
            id: newId(),
            trackId: track.id,
            kind,
            mediaId: media.id,
            name: media.name,
            start,
            duration,
            inPoint: 0,
            textOverlayPath: null,
          },
          track.id
        );
        project.clips.push(clip);
        if (isAudio) audioCursor += duration;
        else videoCursor += duration;
      }
      project.createdAt = now;
      project.updatedAt = now;
      resetEditorState(project, null, true, null);
      editRevision += 1;
      hydrateMediaCaches(project);
      scheduleAutosave();
      state.toast('success', 'Project ready', `${items.length} media file(s) placed on the timeline.`);
    } finally {
      set({ importingCount: 0 });
    }
  },

  goHome: (force = false) => {
    const state = get();
    if (state.exporting) {
      state.toast('warning', 'Export in progress', 'Wait for the export to finish or cancel it first.');
      return;
    }
    if (!force && state.screen === 'editor' && state.dirty && state.project) {
      set({
        modal: {
          type: 'confirm',
          title: 'Leave this project?',
          message: `Unsaved changes in "${state.project.name}" will be discarded. An autosave may still be available from Home.`,
          confirmLabel: 'Discard & Go Home',
          danger: true,
          onConfirm: () => get().goHome(true),
        },
      });
      return;
    }
    projectEpoch += 1;
    editRevision += 1;
    clearEditorTimers();
    clearMediaCaches();
    overlayError = null;
    lastSavedSignature = null;
    set({
      screen: 'home',
      project: null,
      projectPath: null,
      dirty: false,
      lastSavedAt: null,
      lastAutosaveAt: null,
      autosaveId: null,
      autosaving: false,
      past: [],
      future: [],
      selection: [],
      selectedTrackId: null,
      selectedMediaId: null,
      time: 0,
      playing: false,
      previewOriginal: false,
      previewFullscreen: false,
      overlayPending: false,
      clipboard: null,
      exportDone: null,
      exportProgress: null,
      exporting: false,
      exportJobId: null,
      busyLabel: null,
      modal: null,
      thumbs: {},
      waveforms: {},
    });
    void get().refreshRecent();
    void get().refreshAutosaves();
  },

  recoverAutosave: async (id) => {
    try {
      const res = await readAutosave(id);
      const project = await recoverMissingInPlace(normalizeProject(res.project));
      const savedPath = project.savedPath || null;
      const savedAt = project.savedAt || null;
      resetEditorState(project, savedPath, true, savedAt);
      editRevision += 1;
      set({ autosaveId: id, lastAutosaveAt: res.savedAt });
      hydrateMediaCaches(project);
      scheduleAutosave();
      get().toast('success', 'Recovered autosave', `${project.name} was restored from an autosave ${timeAgo(res.savedAt)}.`);
    } catch (error) {
      get().toast('error', 'Could not recover autosave', error instanceof Error ? error.message : String(error));
    }
  },

  discardAutosave: async (id) => {
    try {
      await deleteAutosave(id);
      if (get().autosaveId === id) set({ autosaveId: null, lastAutosaveAt: null });
      await get().refreshAutosaves();
      get().toast('info', 'Autosave discarded');
    } catch (error) {
      get().toast('error', 'Could not discard autosave', error instanceof Error ? error.message : String(error));
    }
  },

  saveProject: async (saveAs = false) => {
    const state = get();
    if (!state.project) return false;
    if (saveInFlight) return false;
    saveInFlight = true;
    const epoch = projectEpoch;
    const projectId = state.project.id;
    try {
      await flushOverlaysInternal();
      const current = get();
      if (epoch !== projectEpoch || !current.project || current.project.id !== projectId) return false;
      let path = saveAs ? null : current.projectPath;
      if (!path) {
        if (!isTauri()) {
          current.toast('warning', 'Desktop app required', 'Saving projects to disk needs the desktop app.');
          return false;
        }
        const fallbackDir = current.settings.defaultProjectDir?.trim() || '';
        const suggested = path
          ? joinPath(fallbackDir, defaultProjectFile(current.project))
          : joinPath(fallbackDir, defaultProjectFile(current.project));
        const picked = await pickSaveProject(suggested);
        if (!picked) return false;
        path = /\.vcproj$/i.test(picked) ? picked : `${picked}.vcproj`;
        if (epoch !== projectEpoch || get().project?.id !== projectId) return false;
      }
      const latest = get();
      if (!latest.project || epoch !== projectEpoch) return false;
      const draft = clone(latest.project);
      draft.savedPath = path;
      const revisionAtSave = editRevision;
      const oldAutosaveId = latest.autosaveId;
      const res = await saveProjectApi(path, draft);
      if (epoch !== projectEpoch || get().project?.id !== projectId) return false;
      const savedAt = res.savedAt || Date.now();
      const savedSignature = projectContentSignature(draft);
      useEditor.setState((s) => {
        if (!s.project || s.project.id !== projectId) return s;
        const unchanged = editRevision === revisionAtSave;
        const project: Project = {
          ...s.project,
          savedPath: res.path || path,
          savedAt,
        };
        return {
          project,
          projectPath: res.path || path,
          lastSavedAt: savedAt,
          dirty: unchanged ? false : s.dirty,
          autosaveId: s.autosaveId === oldAutosaveId ? null : s.autosaveId,
        };
      });
      lastSavedSignature = savedSignature;
      if (oldAutosaveId && oldAutosaveId !== get().autosaveId) {
        void deleteAutosave(oldAutosaveId).catch(() => undefined);
      }
      if (editRevision !== revisionAtSave) scheduleAutosave();
      recordRecent(get().project || draft, res.path || path, savedAt);
      void get().refreshAutosaves();
      get().toast('success', 'Project saved', res.path || path);
      return true;
    } catch (error) {
      get().toast('error', 'Could not save project', error instanceof Error ? error.message : String(error));
      return false;
    } finally {
      saveInFlight = false;
    }
  },

  select: (ids, additive = false) => {
    const state = get();
    const valid = new Set(state.project?.clips.map((c) => c.id) || []);
    const filtered = ids.filter((id) => valid.has(id));
    if (!additive) {
      set({
        selection: filtered,
        selectedTrackId: filtered.length
          ? state.project?.clips.find((c) => c.id === filtered[0])?.trackId || state.selectedTrackId
          : state.selectedTrackId,
      });
      return;
    }
    set((s) => {
      const next = new Set(s.selection);
      for (const id of filtered) {
        if (next.has(id)) next.delete(id);
        else next.add(id);
      }
      return { selection: Array.from(next) };
    });
  },

  selectTrack: (id) => set({ selectedTrackId: id }),
  selectMedia: (id) => set({ selectedMediaId: id }),
  setLeftTab: (tab) => set({ leftTab: tab }),

  beginTx: (label) => {
    const state = get();
    if (!state.project || txState) return;
    txState = {
      label,
      project: clone(state.project),
      selection: [...state.selection],
      time: state.time,
      dirty: state.dirty,
      savedAt: state.lastSavedAt,
      revision: editRevision,
      changed: false,
    };
  },

  endTx: () => {
    if (!txState) return;
    const tx = txState;
    txState = null;
    const state = get();
    if (!state.project) return;
    if (projectContentSignature(tx.project) === projectContentSignature(state.project)) {
      set({
        project: tx.project,
        dirty: tx.dirty,
        lastSavedAt: tx.savedAt,
      });
      editRevision = tx.revision;
      return;
    }
    const committed = clone(state.project);
    set((s) => ({
      dirty: true,
      past: pushHistory(s.past, {
        label: tx.label,
        project: clone(tx.project),
        selection: tx.selection,
        time: tx.time,
      }),
      future: [],
    }));
    editRevision += 1;
    scheduleOverlayWork();
    scheduleAutosave();
    void committed;
  },

  cancelTx: () => {
    if (!txState) return;
    const tx = txState;
    txState = null;
    const valid = new Set(tx.project.clips.map((c) => c.id));
    const duration = projectDuration(tx.project);
    editRevision = tx.revision;
    set((s) => ({
      project: tx.project,
      dirty: tx.dirty,
      lastSavedAt: tx.savedAt,
      selection: tx.selection.filter((id) => valid.has(id)),
      selectedTrackId: tx.project.tracks.some((t) => t.id === s.selectedTrackId)
        ? s.selectedTrackId
        : tx.project.tracks[0]?.id ?? null,
      time: clamp(tx.time, 0, duration),
    }));
    overlayFailed.clear();
    seedOverlayCache(tx.project);
    scheduleOverlayWork();
  },

  undo: () => {
    const state = get();
    if (!state.project) return;
    if (txState) get().cancelTx();
    const s = get();
    if (!s.past.length || !s.project) return;
    const previous = s.past[s.past.length - 1];
    const current: HistoryEntry = {
      label: previous.label,
      project: clone(s.project),
      selection: [...s.selection],
      time: s.time,
    };
    const valid = new Set(previous.project.clips.map((c) => c.id));
    const duration = projectDuration(previous.project);
    const dirty = lastSavedSignature ? projectContentSignature(previous.project) !== lastSavedSignature : true;
    overlayFailed.clear();
    seedOverlayCache(previous.project);
    editRevision += 1;
    set({
      project: prepareRestoredProject(previous.project),
      past: s.past.slice(0, -1),
      future: [current, ...s.future].slice(0, 80),
      selection: previous.selection.filter((id) => valid.has(id)),
      selectedTrackId: previous.project.tracks.some((t) => t.id === s.selectedTrackId)
        ? s.selectedTrackId
        : previous.project.tracks[0]?.id ?? null,
      time: clamp(previous.time, 0, duration),
      playing: false,
      dirty,
    });
    scheduleOverlayWork();
    scheduleAutosave();
  },

  redo: () => {
    const state = get();
    if (!state.project || !state.future.length) return;
    const next = state.future[0];
    const current: HistoryEntry = {
      label: next.label,
      project: clone(state.project),
      selection: [...state.selection],
      time: state.time,
    };
    const valid = new Set(next.project.clips.map((c) => c.id));
    const duration = projectDuration(next.project);
    const dirty = lastSavedSignature ? projectContentSignature(next.project) !== lastSavedSignature : true;
    const firstSelectedClip = next.project.clips.find((c) => next.selection.includes(c.id));
    overlayFailed.clear();
    seedOverlayCache(next.project);
    editRevision += 1;
    set({
      project: prepareRestoredProject(next.project),
      past: pushHistory(state.past, current),
      future: state.future.slice(1),
      selection: next.selection.filter((id) => valid.has(id)),
      selectedTrackId: next.project.tracks.some((t) => t.id === state.selectedTrackId)
        ? state.selectedTrackId
        : firstSelectedClip?.trackId || next.project.tracks[0]?.id || null,
      time: clamp(next.time, 0, duration),
      playing: false,
      dirty,
    });
    scheduleOverlayWork();
    scheduleAutosave();
  },

  setTime: (time) => {
    const state = get();
    const duration = projectDuration(state.project);
    set({ time: clamp(time, 0, duration) });
  },

  setPlaying: (playing) => {
    const state = get();
    if (playing && (!state.project || projectDuration(state.project) <= 0)) return;
    if (playing && state.time >= projectDuration(state.project) - 0.01) {
      set({ time: 0, playing: true });
      return;
    }
    set({ playing });
  },

  togglePlay: () => get().setPlaying(!get().playing),

  stepFrame: (direction) => {
    const state = get();
    const fps = state.project?.settings.fps || 30;
    get().setTime(state.time + (direction * 1) / fps);
  },

  setPps: (pps) => set({ pps: clamp(pps, 4, 600) }),
  zoomTimeline: (factor) => set((s) => ({ pps: clamp(s.pps * factor, 4, 600) })),
  setSnap: (snap) => set({ snap }),
  setTimelineHeight: (height) => set({ timelineHeight: clamp(Math.round(height), 180, 620) }),
  setPreviewQuality: (quality) => set({ previewQuality: quality }),
  setPreviewOriginal: (value) => set({ previewOriginal: value }),
  setPreviewVolume: (volume) => set({ previewVolume: clamp(volume, 0, 1) }),
  setPreviewMuted: (muted) => set({ previewMuted: muted }),
  setPreviewFullscreen: (value) => set({ previewFullscreen: value }),

  updateProjectName: (name) => {
    const next = name.trim().slice(0, 120);
    if (!next) return;
    applyMutation((draft) => {
      draft.name = next;
    }, 'Rename project');
  },

  updateProjectSettings: (patch) => {
    const state = get();
    if (!state.project) return;
    const prev = state.project.settings;
    const width = patch.width !== undefined ? clamp(isEven(Math.round(patch.width)), 64, 7680) : prev.width;
    const height = patch.height !== undefined ? clamp(isEven(Math.round(patch.height)), 64, 7680) : prev.height;
    const fps = patch.fps !== undefined ? clamp(round(patch.fps, 3), 1, 240) : prev.fps;
    const background =
      patch.background !== undefined && /^#[0-9a-fA-F]{6}$/.test(patch.background) ? patch.background : prev.background;
    if (width === prev.width && height === prev.height && fps === prev.fps && background === prev.background) return;
    const resolutionChanged = width !== prev.width || height !== prev.height;
    if (resolutionChanged) {
      for (const clip of state.project.clips) {
        if (hasOverlayData(clip)) {
          overlayRendered.delete(clip.id);
          overlayFailed.delete(clip.id);
        }
      }
    }
    applyMutation(
      (draft) => {
        draft.settings = { width, height, fps, background };
        if (resolutionChanged) {
          for (const clip of draft.clips) {
            if (hasOverlayData(clip)) clip.textOverlayPath = null;
          }
        }
      },
      'Project settings'
    );
  },

  setExportSettings: (patch) => {
    const state = get();
    if (!state.project) return;
    applyMutation(
      (draft) => {
        const merged = { ...draft.exportSettings, ...patch };
        if (patch.quality !== undefined && patch.crf === undefined) {
          const option = QUALITY_OPTIONS.find((q) => q.value === patch.quality);
          if (option) merged.crf = option.crf;
        }
        draft.exportSettings = normalizeExportSettings(merged);
      },
      'Export settings'
    );
  },

  addMarker: (time, label, color) => {
    const state = get();
    if (!state.project) return;
    const t = round(Math.max(0, time ?? state.time), 3);
    const existing = (state.project.markers ?? []).find((m) => Math.abs(m.time - t) < 0.08);
    if (existing && time === undefined && label === undefined) {
      applyMutation(
        (draft) => {
          draft.markers = (draft.markers ?? []).filter((m) => m.id !== existing.id);
        },
        'Remove marker'
      );
      return;
    }
    applyMutation(
      (draft) => {
        const list = draft.markers ?? [];
        const nextNum = list.length + 1;
        draft.markers = [
          ...list,
          {
            id: newId(),
            time: t,
            label: (label || '').trim() || `Marker ${nextNum}`,
            color: color || '#7C6CFF',
          },
        ].sort((a, b) => a.time - b.time);
      },
      'Add marker'
    );
  },

  updateMarker: (id, patch) => {
    const state = get();
    if (!state.project) return;
    applyMutation(
      (draft) => {
        draft.markers = (draft.markers ?? [])
          .map((m) => (m.id === id ? { ...m, ...patch } : m))
          .sort((a, b) => a.time - b.time);
      },
      'Update marker'
    );
  },

  removeMarker: (id) => {
    const state = get();
    if (!state.project) return;
    applyMutation(
      (draft) => {
        draft.markers = (draft.markers ?? []).filter((m) => m.id !== id);
      },
      'Remove marker'
    );
  },

  addTrack: (kind, name) => {
    const state = get();
    if (!state.project) return null;
    const id = newId();
    const applied = applyMutation(
      (draft) => {
        const track: Track = {
          id,
          kind,
          name: (name || '').trim() || pickTrackName(draft.tracks, kind),
          locked: false,
          hidden: false,
          muted: false,
          volume: 1,
          height: TRACK_DEFAULT_HEIGHT[kind],
        };
        draft.tracks.splice(trackInsertIndex(draft.tracks, kind), 0, track);
      },
      `Add ${TRACK_KIND_LABEL[kind]} track`
    );
    if (!applied) return null;
    set({ selectedTrackId: id });
    return id;
  },

  updateTrack: (id, patch) => {
    applyMutation(
      (draft) => {
        const track = draft.tracks.find((t) => t.id === id);
        if (!track) return;
        if (patch.name !== undefined) {
          const name = patch.name.trim().slice(0, 60);
          if (name) track.name = name;
        }
        if (patch.locked !== undefined) track.locked = !!patch.locked;
        if (patch.hidden !== undefined) track.hidden = !!patch.hidden;
        if (patch.muted !== undefined) track.muted = !!patch.muted;
        if (patch.volume !== undefined) track.volume = clamp(patch.volume, 0, 2);
        if (patch.height !== undefined) track.height = clamp(Math.round(patch.height), MIN_TRACK_HEIGHT, MAX_TRACK_HEIGHT);
      },
      'Update track'
    );
  },

  removeTrack: (id) => {
    const state = get();
    if (!state.project) return;
    const track = state.project.tracks.find((t) => t.id === id);
    if (!track) return;
    const removedClipIds = new Set(state.project.clips.filter((c) => c.trackId === id).map((c) => c.id));
    const remaining = state.project.tracks.length > 1;
    if (!remaining) {
      get().toast('warning', 'Cannot delete the last track', 'A project needs at least one track.');
      return;
    }
    const applied = applyMutation(
      (draft) => {
        draft.tracks = draft.tracks.filter((t) => t.id !== id);
        draft.clips = draft.clips.filter((c) => c.trackId !== id);
        if (draft.tracks.length === 0) draft.tracks = createEmptyProject('tmp', 1280, 720, 30).tracks;
      },
      `Delete ${track.name} track`
    );
    if (applied) {
      set((s) => ({
        selection: s.selection.filter((cid) => !removedClipIds.has(cid)),
        selectedTrackId: s.selectedTrackId === id ? get().project?.tracks[0]?.id ?? null : s.selectedTrackId,
      }));
      for (const cid of removedClipIds) {
        overlayRendered.delete(cid);
        overlayFailed.delete(cid);
      }
    }
  },

  moveTrack: (id, direction) => {
    applyMutation(
      (draft) => {
        const index = draft.tracks.findIndex((t) => t.id === id);
        const next = index + direction;
        if (index < 0 || next < 0 || next >= draft.tracks.length) return;
        const [track] = draft.tracks.splice(index, 1);
        draft.tracks.splice(next, 0, track);
      },
      'Reorder tracks'
    );
  },
  importMedia: async (paths) => {
    const initial = get();
    if (!initial.project) return [];
    let requested = paths;
    if (!requested) {
      try {
        requested = await pickMediaFiles();
      } catch (error) {
        initial.toast('error', 'Could not open file picker', error instanceof Error ? error.message : String(error));
        return [];
      }
    }
    if (!requested.length) return [];
    const projectAtStart = get().project;
    if (!projectAtStart) return [];
    const epoch = projectEpoch;
    const projectId = projectAtStart.id;
    const existingLower = new Set(projectAtStart.media.map((m) => m.path.toLowerCase()));
    const accepted: string[] = [];
    const seen = new Set<string>();
    let skipped = 0;
    for (const path of requested) {
      const ext = path.split('/').pop()?.split('\\').pop()?.split('.').pop()?.toLowerCase() || '';
      const lower = path.toLowerCase();
      if (!MEDIA_EXTENSIONS.includes(ext) || existingLower.has(lower) || seen.has(lower)) {
        skipped += 1;
        continue;
      }
      seen.add(lower);
      accepted.push(path);
    }
    if (!accepted.length) {
      get().toast('info', skipped > 1 ? 'Nothing new to import' : 'Unsupported media file', 'Only supported video, audio, and image files that are not already in the project can be imported.');
      return [];
    }
    set({ importingCount: accepted.length });
    let failed = 0;
    let addedItems: MediaItem[] = [];
    try {
      const probed = await mapLimit(accepted, 4, async (path) => {
        const item = await probeOne(path);
        if (!item) failed += 1;
        set((s) => ({ importingCount: Math.max(0, s.importingCount - 1) }));
        return item;
      });
      if (epoch !== projectEpoch || get().project?.id !== projectId) return [];
      const candidates = probed.filter(Boolean) as MediaItem[];
      const stillMissing = new Set(get().project?.media.map((m) => m.path.toLowerCase()) || []);
      addedItems = candidates.filter((m) => !stillMissing.has(m.path.toLowerCase()));
      if (!addedItems.length) {
        get().toast('error', 'Import failed', 'None of the selected files could be read by FFmpeg.');
        return [];
      }
      const applied = applyMutation(
        (draft) => {
          draft.media.push(...clone(addedItems));
        },
        `Import ${addedItems.length} media file${addedItems.length === 1 ? '' : 's'}`
      );
      if (applied) {
        set({ selectedMediaId: addedItems[0].id });
        hydrateMediaCaches(get().project!);
      }
      if (failed > 0) {
        get().toast('warning', `${failed} file${failed === 1 ? '' : 's'} could not be imported`, 'The file may be corrupted or use an unsupported codec.');
      }
      return addedItems;
    } finally {
      set({ importingCount: 0 });
    }
  },

  addMediaToTimeline: (mediaId, start, trackId) => {
    const state = get();
    const project = state.project;
    if (!project) return null;
    const media = project.media.find((m) => m.id === mediaId);
    if (!media) return null;
    if (media.missing) {
      state.toast('warning', 'Media is missing', `Relink "${media.name}" before adding it to the timeline.`);
      return null;
    }
    const requiredKind: TrackKind = media.kind === 'audio' ? 'audio' : 'video';
    if (trackId) {
      const preferred = project.tracks.find((t) => t.id === trackId);
      if (preferred && preferred.kind !== requiredKind) {
        state.toast('warning', 'Incompatible track', `"${media.name}" cannot be placed on the ${preferred.name} track.`);
        return null;
      }
      if (preferred?.locked) {
        state.toast('warning', 'Track is locked', `Unlock "${preferred.name}" before adding clips to it.`);
        return null;
      }
    }
    const base = Math.max(0, start ?? state.time);
    const snapped = snapTime(base, snapTargets(project, new Set(), state.time), state.pps, state.snap).time;
    const kind: ClipKind = media.kind === 'image' ? 'image' : media.kind === 'audio' ? 'audio' : 'video';
    const duration =
      media.kind === 'image'
        ? BASE_DURATION.image
        : Math.max(0.05, media.duration || BASE_DURATION[media.kind as 'video' | 'audio']);
    const clipId = newId();
    let chosenTrackId = '';
    const applied = applyMutation(
      (draft) => {
        const targetTrack = ensureTrackInDraft(draft, requiredKind, trackId);
        chosenTrackId = targetTrack.id;
        const clip = normalizeClip(
          {
            ...createClipDefaults(kind),
            id: clipId,
            trackId: targetTrack.id,
            kind,
            mediaId: media.id,
            name: media.name,
            start: Math.max(0, snapped),
            duration,
            inPoint: 0,
            muted: kind === 'image',
            volume: kind === 'image' || kind === 'audio' ? 1 : 1,
            textOverlayPath: null,
          },
          targetTrack.id
        );
        draft.clips.push(fitClipToMedia(clip, media));
      },
      `Add ${media.name} to timeline`
    );
    if (!applied) return null;
    set({ selection: [clipId], selectedTrackId: chosenTrackId, selectedMediaId: media.id });
    return clipId;
  },

  removeMedia: (mediaId, removeClips) => {
    const state = get();
    const project = state.project;
    if (!project) return;
    const media = project.media.find((m) => m.id === mediaId);
    if (!media) return;
    const used = project.clips.filter((c) => c.mediaId === mediaId);
    if (used.length > 0 && removeClips === false) {
      state.toast('warning', 'Media is in use', `Remove its ${used.length} timeline clip${used.length === 1 ? '' : 's'} first or choose to remove them together.`);
      return;
    }
    const removedIds = new Set(used.map((c) => c.id));
    const applied = applyMutation(
      (draft) => {
        draft.media = draft.media.filter((m) => m.id !== mediaId);
        if (removeClips !== false) draft.clips = draft.clips.filter((c) => c.mediaId !== mediaId);
      },
      `Remove ${media.name} from project`
    );
    if (applied) {
      for (const cid of removedIds) {
        overlayRendered.delete(cid);
        overlayFailed.delete(cid);
      }
      thumbJobs.delete(`${project.id}:${mediaId}`);
      waveJobs.delete(`${project.id}:${mediaId}`);
      proxyJobs.delete(`${project.id}:${mediaId}`);
      set((s) => {
        const { [mediaId]: _t, ...thumbs } = s.thumbs;
        const { [mediaId]: _w, ...waveforms } = s.waveforms;
        return {
          thumbs,
          waveforms,
          selection: s.selection.filter((id) => !removedIds.has(id)),
          selectedMediaId: s.selectedMediaId === mediaId ? null : s.selectedMediaId,
        };
      });
    }
  },

  createProxy: async (mediaId) => {
    const state = get();
    const project = state.project;
    if (!project) return;
    const media = project.media.find((m) => m.id === mediaId);
    if (!media || media.kind !== 'video' || media.proxyPath) return;
    if (!isTauri()) return;
    const epoch = projectEpoch;
    const projectId = project.id;
    const key = `${projectId}:${mediaId}`;
    const existing = proxyJobs.get(key);
    if (existing) return existing;
    const job = (async () => {
      try {
        const path = await generateProxy(media.path);
        if (epoch !== projectEpoch || get().project?.id !== projectId) return;
        applyMutation(
          (draft) => {
            const target = draft.media.find((m) => m.id === mediaId);
            if (target) target.proxyPath = path;
          },
          'Create preview proxy',
          { history: false, autosave: false, overlay: false, dirty: false }
        );
      } catch (error) {
        if (epoch === projectEpoch) {
          get().toast('warning', 'Preview proxy unavailable', error instanceof Error ? error.message : String(error));
        }
      } finally {
        proxyJobs.delete(key);
      }
    })();
    proxyJobs.set(key, job);
    return job;
  },

  relinkMedia: async (mediaId, newPath) => {
    const state = get();
    const project = state.project;
    if (!project) return false;
    const old = project.media.find((m) => m.id === mediaId);
    if (!old) return false;
    const epoch = projectEpoch;
    const projectId = project.id;
    let path = newPath || null;
    if (!path) {
      try {
        path = await pickFile('Relink missing media', MEDIA_EXTENSIONS);
      } catch (error) {
        state.toast('error', 'Could not open file picker', error instanceof Error ? error.message : String(error));
        return false;
      }
    }
    if (!path) return false;
    let info: unknown;
    try {
      info = await probeMedia(path);
    } catch (error) {
      state.toast('error', 'Could not read replacement file', error instanceof Error ? error.message : String(error));
      return false;
    }
    if (epoch !== projectEpoch) return false;
    const current = get();
    const currentProject = current.project;
    if (!currentProject || currentProject.id !== projectId) return false;
    const currentOld = currentProject.media.find((m) => m.id === mediaId);
    if (!currentOld) return false;
    const newItem = makeMediaItem({ ...(info as Record<string, unknown>), path }, currentOld.name);
    if (!newItem) {
      current.toast('error', 'Could not read replacement file');
      return false;
    }
    if (newItem.kind !== currentOld.kind) {
      current.toast('warning', 'Wrong media type', `"${currentOld.name}" needs a ${currentOld.kind} file, but the selected file is ${newItem.kind}.`);
      return false;
    }
    const needsAudio = currentProject.clips.some((c) => c.mediaId === mediaId && c.kind === 'audio');
    if (needsAudio && !newItem.hasAudio) {
      current.toast('warning', 'No audio stream', 'The selected file has no audio stream for the existing audio clips.');
      return false;
    }
    const replacement = normalizeMedia({
      ...(info as Record<string, unknown>),
      id: currentOld.id,
      name: currentOld.name,
      path,
      proxyPath: null,
      missing: false,
    });
    if (!replacement) return false;
    const applied = applyMutation(
      (draft) => {
        draft.media = draft.media.map((m) => (m.id === mediaId ? replacement : m));
        normalizeClipsInDraft(draft);
      },
      `Relink ${currentOld.name}`
    );
    if (applied) {
      proxyJobs.delete(`${projectId}:${mediaId}`);
      set((s) => {
        const { [mediaId]: _t, ...thumbs } = s.thumbs;
        const { [mediaId]: _w, ...waveforms } = s.waveforms;
        return { thumbs, waveforms };
      });
      const fresh = get().project;
      if (fresh) hydrateMediaCaches(fresh);
      get().toast('success', 'Media relinked', `${replacement.name} now points to the new file.`);
    }
    return true;
  },

  checkMissingMedia: async () => {
    const state = get();
    const project = state.project;
    if (!project || !isTauri() || project.media.length === 0) return;
    const epoch = projectEpoch;
    const projectId = project.id;
    let checks: boolean[];
    try {
      checks = await verifyMediaPaths(project.media.map((m) => m.path));
    } catch {
      return;
    }
    if (epoch !== projectEpoch) return;
    const latest = get().project;
    if (!latest || latest.id !== projectId) return;
    const missingById = new Map<string, boolean>();
    latest.media.forEach((m, index) => missingById.set(m.id, !(checks[index] ?? true)));
    if (latest.media.every((m) => !!m.missing === !!missingById.get(m.id))) return;
    useEditor.setState((s) => {
      if (!s.project || s.project.id !== projectId) return s;
      return {
        project: {
          ...s.project,
          media: s.project.media.map((m) => ({ ...m, missing: !!missingById.get(m.id) })),
        },
      };
    });
  },
  updateClip: (id, patch, label) => {
    const state = get();
    const existing = state.project?.clips.find((c) => c.id === id);
    if (!existing || !state.project) return;
    const track = state.project.tracks.find((t) => t.id === existing.trackId);
    if (track?.locked) {
      state.toast('warning', 'Track is locked', `Unlock "${track.name}" to edit its clips.`);
      return;
    }
    const applied = applyMutation((draft) => {
      const before = draft.clips.find((c) => c.id === id);
      const hadTransitionIn = !!before?.transitionIn;
      const added = mergeClipPatchInDraft(draft, id, patch);
      if (added && hadTransitionIn && 'transitionIn' in patch && patch.transitionIn === null) {
        const target = draft.clips.find((c) => c.id === id);
        if (target) repairCutOverlapAfterClearingTransitionIn(draft, target);
      }
    }, label || 'Edit clip');
    if (applied) {
      const updated = get().project?.clips.find((c) => c.id === id);
      if (updated && get().selection.includes(id)) set({ selectedTrackId: updated.trackId });
    }
  },

  updateClips: (patches, label) => {
    const state = get();
    if (!state.project || !patches.length) return;
    const allowed = patches.filter(({ id }) => {
      const clip = state.project?.clips.find((c) => c.id === id);
      if (!clip) return false;
      const track = state.project?.tracks.find((t) => t.id === clip.trackId);
      return !track?.locked;
    });
    if (!allowed.length) {
      state.toast('warning', 'Tracks are locked', 'Unlock the affected tracks to edit clips.');
      return;
    }
    applyMutation((draft) => {
      for (const { id, patch } of allowed) mergeClipPatchInDraft(draft, id, patch);
    }, label || 'Edit clips');
  },

  applyEffectToClip: (clipId, type) => {
    const state = get();
    const project = state.project;
    if (!project) return false;
    const clip = project.clips.find((c) => c.id === clipId);
    if (!clip) return false;
    const track = project.tracks.find((t) => t.id === clip.trackId);
    if (track?.locked) {
      state.toast('warning', 'Track is locked', `Unlock "${track.name}" to edit its clips.`);
      return false;
    }
    const def = EFFECT_DEFS.find((d) => d.type === type);
    if (!def) return false;
    if (clip.effects.some((e) => e.type === type)) {
      state.toast('info', 'Effect already applied', 'Adjust its strength in the Effects panel.');
      return false;
    }
    const effectId = newId();
    const applied = applyMutation((draft) => {
      const target = draft.clips.find((c) => c.id === clipId);
      if (!target) return;
      target.effects.push({ id: effectId, type, intensity: def.defaultIntensity, enabled: true });
    }, `Add ${def.name} effect`);
    if (applied) {
      const st = get();
      if (!st.selection.includes(clipId)) set({ selection: [clipId], selectedTrackId: clip.trackId });
    }
    return applied;
  },

  applyTransitionAtCut: (leftClipId, rightClipId, type, duration) => {
    const state = get();
    const project = state.project;
    if (!project) return false;
    const left = project.clips.find((c) => c.id === leftClipId);
    const right = project.clips.find((c) => c.id === rightClipId);
    if (!left || !right || left.id === right.id) return false;
    if (left.trackId !== right.trackId) {
      state.toast('info', 'Pick two clips on the same track', 'Transitions join neighbouring clips on one track.');
      return false;
    }
    const track = project.tracks.find((t) => t.id === left.trackId);
    if (!track) return false;
    if (track.locked) {
      state.toast('warning', 'Track is locked', `Unlock "${track.name}" to edit its transitions.`);
      return false;
    }
    if (!isVisualCutClip(left) || !isVisualCutClip(right)) {
      state.toast('info', 'Transitions need visual clips', 'Place the cut between two video, image or text clips.');
      return false;
    }
    const ordered = orderedTrackClips(project, track.id);
    const li = ordered.findIndex((c) => c.id === left.id);
    const ri = ordered.findIndex((c) => c.id === right.id);
    if (li < 0 || ri !== li + 1) {
      state.toast('info', 'Those clips are not neighbours', 'A transition joins two clips that sit next to each other on the same track.');
      return false;
    }
    const leftEnd = round(left.start + left.duration, 6);
    if (type === null) {
      if (!right.transitionIn) return false;
      const applied = applyMutation((draft) => {
        const l = draft.clips.find((c) => c.id === leftClipId);
        const r = draft.clips.find((c) => c.id === rightClipId);
        if (!l || !r) return;
        r.transitionIn = null;
        repairCutOverlapAfterClearingTransitionIn(draft, r);
      }, 'Remove transition');
      return applied;
    }
    const def = TRANSITION_DEFS.find((d) => d.type === type);
    if (!def) return false;
    if (right.start > leftEnd + CUT_EPS) {
      state.toast('info', 'Close the gap first', 'A transition needs the two clips to touch. Drag them together, then try again.');
      return false;
    }
    const D = cutTransitionDuration(left, right, duration ?? def.defaultDuration);
    const desiredStart = round(Math.max(left.start, leftEnd - D), 6);
    const changing = !!right.transitionIn;
    const applied = applyMutation((draft) => {
      const l = draft.clips.find((c) => c.id === leftClipId);
      const r = draft.clips.find((c) => c.id === rightClipId);
      if (!l || !r) return;
      const delta = round(desiredStart - r.start, 6);
      if (Math.abs(delta) > 1e-6) {
        const oldStart = r.start;
        for (const c of draft.clips) {
          if (c.id === l.id || c.trackId !== r.trackId) continue;
          if (c.start >= oldStart - 1e-6) c.start = round(Math.max(0, c.start + delta), 6);
        }
      }
      l.transitionOut = null;
      r.transitionIn = { type, duration: D };
    }, `${changing ? 'Change' : 'Apply'} ${def.name} transition`);
    return applied;
  },

  applyTransitionToAllCuts: (type, duration) => {
    const state = get();
    const project = state.project;
    if (!project) return 0;
    const def = TRANSITION_DEFS.find((d) => d.type === type);
    if (!def) return 0;
    let planned = 0;
    const applied = applyMutation((draft) => {
      for (const track of draft.tracks) {
        if (track.locked) continue;
        const ordered = orderedTrackClips(draft, track.id);
        for (let i = 0; i < ordered.length - 1; i++) {
          const l = ordered[i];
          const r = ordered[i + 1];
          if (!isVisualCutClip(l) || !isVisualCutClip(r)) continue;
          const leftEnd = round(l.start + l.duration, 6);
          if (r.start > leftEnd + CUT_EPS) continue;
          const D = cutTransitionDuration(l, r, duration ?? def.defaultDuration);
          const desiredStart = round(Math.max(l.start, leftEnd - D), 6);
          const delta = round(desiredStart - r.start, 6);
          if (Math.abs(delta) > 1e-6) {
            const oldStart = r.start;
            for (const c of draft.clips) {
              if (c.id === l.id || c.trackId !== r.trackId) continue;
              if (c.start >= oldStart - 1e-6) c.start = round(Math.max(0, c.start + delta), 6);
            }
          }
          l.transitionOut = null;
          r.transitionIn = { type, duration: D };
          planned += 1;
        }
      }
    }, `Apply ${def.name} to all cuts`);
    if (!planned) {
      state.toast('info', 'No cuts to apply', 'Place visual clips next to each other on an unlocked track first.');
      return 0;
    }
    if (applied) {
      state.toast('success', `${def.name} applied`, `${planned} cut${planned === 1 ? '' : 's'} now blend with ${def.name}.`);
    }
    return planned;
  },

  toggleKeyframe: (clipId, prop, value, localTime) => {
    const state = get();
    if (!state.project) return;
    const clip = state.project.clips.find((c) => c.id === clipId);
    if (!clip) return;
    const t = round(clamp(localTime ?? (state.time - clip.start), 0, clip.duration), 3);
    applyMutation(
      (draft) => {
        const target = draft.clips.find((c) => c.id === clipId);
        if (!target) return;
        const map = { ...(target.keyframes ?? {}) };
        const list = [...(map[prop] ?? [])];
        const existingIdx = list.findIndex((k) => Math.abs(k.time - t) < 0.05);
        if (existingIdx >= 0) {
          list.splice(existingIdx, 1);
        } else {
          list.push({ id: newId(), time: t, value: round(value, 4), easing: 'easeInOut' });
          list.sort((a, b) => a.time - b.time);
        }
        if (list.length > 0) map[prop] = list;
        else delete map[prop];
        target.keyframes = Object.keys(map).length > 0 ? map : undefined;
      },
      'Toggle keyframe'
    );
  },

  clearKeyframes: (clipId, prop) => {
    const state = get();
    if (!state.project) return;
    applyMutation(
      (draft) => {
        const target = draft.clips.find((c) => c.id === clipId);
        if (!target || !target.keyframes) return;
        if (!prop) {
          target.keyframes = undefined;
          return;
        }
        const map = { ...target.keyframes };
        delete map[prop];
        target.keyframes = Object.keys(map).length > 0 ? map : undefined;
      },
      'Clear keyframes'
    );
  },

  addTextPreset: (presetId, opts) => {
    const state = get();
    if (!state.project) return null;
    const preset = TEXT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return null;
    const clipId = newId();
    const applied = applyMutation((draft) => {
      const preferred = opts?.trackId ? draft.tracks.find((t) => t.id === opts.trackId) : null;
      const track = preferred && preferred.kind === 'text' && !preferred.locked ? preferred : fallbackTrackInDraft(draft, 'text');
      const at =
        opts?.start !== undefined
          ? round(Math.max(0, opts.start), 6)
          : clamp(Math.max(0, state.time), 0, Math.max(0, projectDuration(draft)));
      const base = createClipDefaults('text');
      const clip = normalizeClip(
        {
          ...base,
          id: clipId,
          trackId: track.id,
          kind: 'text',
          name: preset.name,
          start: at,
          duration: preset.duration,
          inPoint: 0,
          speed: 1,
          muted: true,
          volume: 0,
          overlayKind: 'text',
          textData: normalizeTextData(preset.style),
          transitionIn: preset.transitionIn,
          transitionOut: preset.transitionOut,
          textOverlayPath: null,
        },
        track.id
      );
      draft.clips.push(clip);
    }, `Add ${preset.name} text`);
    if (!applied) return null;
    set({ selection: [clipId], selectedTrackId: get().project?.clips.find((c) => c.id === clipId)?.trackId || null, leftTab: 'text' });
    return clipId;
  },

  addCustomText: () => {
    const state = get();
    if (!state.project) return null;
    const template = TEXT_PRESETS.find((p) => p.id === 'minimal') || TEXT_PRESETS[0];
    if (!template) return null;
    const textStyle = normalizeTextData({ ...template.style, text: 'Your text here' });
    const clipId = newId();
    const applied = applyMutation((draft) => {
      const track = fallbackTrackInDraft(draft, 'text');
      const clip = normalizeClip(
        {
          ...createClipDefaults('text'),
          id: clipId,
          trackId: track.id,
          kind: 'text',
          name: 'Text',
          start: clamp(Math.max(0, state.time), 0, Math.max(0, projectDuration(draft))),
          duration: BASE_DURATION.text,
          inPoint: 0,
          speed: 1,
          muted: true,
          volume: 0,
          overlayKind: 'text',
          textData: textStyle,
          textOverlayPath: null,
        },
        track.id
      );
      draft.clips.push(clip);
    }, 'Add text');
    if (!applied) return null;
    set({ selection: [clipId], selectedTrackId: get().project?.clips.find((c) => c.id === clipId)?.trackId || null, leftTab: 'text' });
    return clipId;
  },

  addShapeClip: (data, kind, name, opts) => {
    const state = get();
    if (!state.project || !data) return null;
    const shapeData = normalizeShapeData(data);
    const clipId = newId();
    const applied = applyMutation((draft) => {
      const preferred = opts?.trackId ? draft.tracks.find((t) => t.id === opts.trackId) : null;
      const clip = makeOverlayClip(
        draft,
        kind,
        name || (kind === 'sticker' ? 'Sticker' : 'Shape'),
        undefined,
        shapeData,
        BASE_DURATION.shape,
        'overlay',
        opts?.start,
        preferred && preferred.kind === 'overlay' && !preferred.locked ? preferred.id : undefined
      );
      clip.id = clipId;
      draft.clips.push(clip);
    }, `Add ${name || kind}`);
    if (!applied) return null;
    set({ selection: [clipId], selectedTrackId: get().project?.clips.find((c) => c.id === clipId)?.trackId || null, leftTab: kind === 'sticker' ? 'stickers' : 'assets' });
    return clipId;
  },

  splitAtPlayhead: () => {
    const state = get();
    const project = state.project;
    if (!project) return;
    const cut = clamp(state.time, 0, projectDuration(project));
    const unlocked = new Map(project.tracks.map((t) => [t.id, !t.locked]));
    const inside = (clip: Clip) =>
      !!unlocked.get(clip.trackId) && cut > clip.start + 0.02 && cut < clip.start + clip.duration - 0.02;
    const selectedSet = new Set(state.selection);
    const selectedInside = project.clips.filter((c) => selectedSet.has(c.id) && inside(c));
    const targets = (selectedInside.length ? selectedInside : project.clips.filter(inside)).map((c) => c.id);
    if (!targets.length) {
      state.toast('info', 'Nothing to split here', 'Move the playhead over an unlocked clip, away from its edges.');
      return;
    }
    const targetSet = new Set(targets);
    const newIds: string[] = [];
    const applied = applyMutation(
      (draft) => {
        const out: Clip[] = [];
        for (const clip of draft.clips) {
          if (!targetSet.has(clip.id)) {
            out.push(clip);
            continue;
          }
          const track = draft.tracks.find((t) => t.id === clip.trackId);
          if (!track || track.locked) {
            out.push(clip);
            continue;
          }
          const leftLen = round(cut - clip.start, 6);
          const rightLen = round(clip.duration - leftLen, 6);
          if (leftLen < 0.02 || rightLen < 0.02) {
            out.push(clip);
            continue;
          }
          const left = normalizeClip(
            {
              ...clip,
              duration: leftLen,
              transitionOut: null,
              fadeOut: 0,
              audioFadeOut: 0,
            },
            track.id
          );
          const rightId = newId();
          const right = normalizeClip(
            {
              ...clone(clip),
              id: rightId,
              start: round(clip.start + leftLen, 6),
              duration: rightLen,
              inPoint: round(clip.inPoint + leftLen * clip.speed, 6),
              transitionIn: null,
              fadeIn: 0,
              audioFadeIn: 0,
              textOverlayPath: null,
            },
            track.id
          );
          overlayRendered.delete(rightId);
          out.push(left, right);
          newIds.push(rightId);
        }
        draft.clips = out;
      },
      'Split clip'
    );
    if (applied) {
      set({ selection: newIds, playing: false });
    }
  },

  deleteSelection: (ripple = false, confirmed = false) => {
    const state = get();
    const project = state.project;
    if (!project || state.selection.length === 0) return;
    if (state.settings.confirmDelete && !confirmed) {
      set({
        modal: {
          type: 'confirm',
          title: ripple ? 'Ripple delete selected clips?' : 'Delete selected clips?',
          message: ripple
            ? 'The selected clips will be removed and later clips on each track will shift left to close the gaps.'
            : 'The selected clips will be removed from the timeline. You can undo this with Ctrl+Z.',
          confirmLabel: ripple ? 'Ripple Delete' : 'Delete',
          danger: true,
          onConfirm: () => get().deleteSelection(ripple, true),
        },
      });
      return;
    }
    const selectedSet = new Set(state.selection);
    const unlocked = new Map(project.tracks.map((t) => [t.id, !t.locked]));
    const targets = project.clips.filter((c) => selectedSet.has(c.id) && !!unlocked.get(c.trackId));
    const lockedSelected = project.clips.filter((c) => selectedSet.has(c.id) && !unlocked.get(c.trackId));
    if (!targets.length) {
      if (lockedSelected.length) state.toast('warning', 'Tracks are locked', 'Unlock the affected tracks before deleting their clips.');
      return;
    }
    const targetIds = new Set(targets.map((c) => c.id));
    const intervalsByTrack = new Map<string, Array<{ start: number; end: number }>>();
    for (const clip of targets) {
      const list = intervalsByTrack.get(clip.trackId) || [];
      list.push({ start: clip.start, end: clip.start + clip.duration });
      intervalsByTrack.set(clip.trackId, list);
    }
    for (const [trackId, list] of intervalsByTrack) {
      list.sort((a, b) => a.start - b.start);
      const merged: Array<{ start: number; end: number }> = [];
      for (const iv of list) {
        const last = merged[merged.length - 1];
        if (last && iv.start <= last.end + 1e-6) last.end = Math.max(last.end, iv.end);
        else merged.push({ ...iv });
      }
      intervalsByTrack.set(trackId, merged);
    }
    const applied = applyMutation(
      (draft) => {
        if (!ripple) {
          draft.clips = draft.clips.filter((c) => !targetIds.has(c.id));
          return;
        }
        const remaining: Clip[] = [];
        for (const clip of draft.clips) {
          if (targetIds.has(clip.id)) continue;
          const intervals = intervalsByTrack.get(clip.trackId);
          if (!intervals || !intervals.length) {
            remaining.push(clip);
            continue;
          }
          let removedBefore = 0;
          for (const iv of intervals) {
            if (iv.end <= clip.start + 1e-6) removedBefore += iv.end - iv.start;
          }
          remaining.push(removedBefore > 0 ? { ...clip, start: Math.max(0, round(clip.start - removedBefore, 6)) } : clip);
        }
        draft.clips = remaining;
      },
      ripple ? 'Ripple delete' : 'Delete clips'
    );
    if (applied) {
      for (const id of targetIds) {
        overlayRendered.delete(id);
        overlayFailed.delete(id);
      }
      set((s) => ({
        selection: s.selection.filter((id) => !targetIds.has(id)),
        playing: false,
      }));
      if (lockedSelected.length) {
        state.toast('warning', 'Some clips were not deleted', 'Clips on locked tracks were left untouched.');
      }
    }
  },

  duplicateSelection: () => {
    const state = get();
    const project = state.project;
    if (!project || !state.selection.length) return;
    const selectedSet = new Set(state.selection);
    const unlocked = new Map(project.tracks.map((t) => [t.id, !t.locked]));
    const sources = project.clips.filter((c) => selectedSet.has(c.id) && !!unlocked.get(c.trackId));
    if (!sources.length) {
      state.toast('warning', 'Tracks are locked', 'Unlock the affected tracks to duplicate their clips.');
      return;
    }
    const minStart = Math.min(...sources.map((c) => c.start));
    const maxEnd = Math.max(...sources.map((c) => c.start + c.duration));
    const span = Math.max(0.02, maxEnd - minStart);
    const newIds: string[] = [];
    const applied = applyMutation(
      (draft) => {
        const copies: Clip[] = [];
        for (const source of sources) {
          const original = draft.clips.find((c) => c.id === source.id);
          if (!original) continue;
          let dest = draft.tracks.find((t) => t.id === original.trackId);
          if (!dest || dest.locked || !trackAcceptsClip(dest, original)) {
            dest = fallbackTrackInDraft(draft, trackKindForClip(original));
          }
          const copyId = newId();
          const copy = normalizeClip(
            {
              ...clone(original),
              id: copyId,
              trackId: dest.id,
              start: original.start + span,
              textOverlayPath: null,
            },
            dest.id
          );
          const fitted = fitClipToMedia(copy, mediaForClip(draft, copy));
          overlayRendered.delete(copyId);
          copies.push(fitted);
          newIds.push(copyId);
        }
        draft.clips.push(...copies);
      },
      'Duplicate clips'
    );
    if (applied && newIds.length) {
      const first = get().project?.clips.find((c) => c.id === newIds[0]);
      set({ selection: newIds, selectedTrackId: first?.trackId || null });
    }
  },

  copySelection: () => {
    const state = get();
    if (!state.project || !state.selection.length) return;
    const selectedSet = new Set(state.selection);
    const clips = state.project.clips.filter((c) => selectedSet.has(c.id));
    if (!clips.length) return;
    set({ clipboard: { clips: clone(clips), createdAt: Date.now() } });
    state.toast('info', 'Copied', `${clips.length} clip${clips.length === 1 ? '' : 's'} ready to paste at the playhead.`);
  },

  pasteAtPlayhead: () => {
    const state = get();
    const project = state.project;
    if (!project) return;
    if (!state.clipboard || !state.clipboard.clips.length) {
      state.toast('info', 'Clipboard is empty', 'Copy or cut clips first, then paste them at the playhead.');
      return;
    }
    const sourceClips = state.clipboard.clips;
    const minStart = Math.min(...sourceClips.map((c) => c.start));
    const offset = Math.max(0, state.time) - minStart;
    const newIds: string[] = [];
    const applied = applyMutation(
      (draft) => {
        const copies: Clip[] = [];
        for (const source of sourceClips) {
          let dest = draft.tracks.find(
            (t) => t.id === source.trackId && !t.locked && trackAcceptsClip(t, source)
          );
          if (!dest) dest = fallbackTrackInDraft(draft, trackKindForClip(source));
          const copyId = newId();
          const copy = normalizeClip(
            {
              ...clone(source),
              id: copyId,
              trackId: dest.id,
              start: Math.max(0, source.start + offset),
              textOverlayPath: null,
            },
            dest.id
          );
          const fitted = fitClipToMedia(copy, mediaForClip(draft, copy));
          overlayRendered.delete(copyId);
          copies.push(fitted);
          newIds.push(copyId);
        }
        draft.clips.push(...copies);
      },
      'Paste clips'
    );
    if (applied && newIds.length) {
      const first = get().project?.clips.find((c) => c.id === newIds[0]);
      set({
        selection: newIds,
        selectedTrackId: first?.trackId || get().selectedTrackId,
        playing: false,
      });
    }
  },

  detachAudio: (clipId) => {
    const state = get();
    const project = state.project;
    if (!project) return;
    const clip = project.clips.find((c) => c.id === clipId);
    if (!clip) return;
    if (clip.kind !== 'video') {
      state.toast('info', 'Only video clips have audio to detach');
      return;
    }
    const track = trackForClip(project, clip);
    if (track?.locked) {
      state.toast('warning', 'Track is locked', `Unlock "${track.name}" before detaching audio.`);
      return;
    }
    const media = mediaForClip(project, clip);
    if (!media || !media.hasAudio) {
      state.toast('info', 'This clip has no audio stream', 'There is nothing to detach from this video.');
      return;
    }
    const newIdValue = newId();
    let targetTrackId = '';
    const applied = applyMutation(
      (draft) => {
        const original = draft.clips.find((c) => c.id === clipId);
        if (!original) return;
        const audioTrack = fallbackTrackInDraft(draft, 'audio');
        targetTrackId = audioTrack.id;
        const audioClip = normalizeClip(
          {
            ...createClipDefaults('audio'),
            id: newIdValue,
            trackId: audioTrack.id,
            kind: 'audio',
            mediaId: original.mediaId,
            name: `${original.name} (audio)`,
            start: original.start,
            duration: original.duration,
            inPoint: original.inPoint,
            speed: original.speed,
            volume: original.volume,
            audioFadeIn: original.audioFadeIn,
            audioFadeOut: original.audioFadeOut,
            muted: original.muted,
            transitionIn: null,
            transitionOut: null,
            textOverlayPath: null,
          },
          audioTrack.id
        );
        original.muted = true;
        draft.clips.push(fitClipToMedia(audioClip, mediaForClip(draft, audioClip)));
      },
      'Detach audio'
    );
    if (applied) {
      set({ selection: [newIdValue], selectedTrackId: targetTrackId });
      state.toast('success', 'Audio detached', 'A linked audio clip was placed on an audio track.');
    }
  },

  reverseClip: async (clipId) => {
    const state = get();
    const project = state.project;
    if (!project) return;
    const clip = project.clips.find((c) => c.id === clipId);
    if (!clip) return;
    const track = trackForClip(project, clip);
    const media = mediaForClip(project, clip);
    if (!track || track.locked) {
      state.toast('warning', 'Track is locked', 'Unlock the track before reversing a clip.');
      return;
    }
    if ((clip.kind !== 'video' && clip.kind !== 'audio') || !media) {
      state.toast('info', 'Only video and audio clips can be reversed');
      return;
    }
    const sourceDur = clip.duration * clip.speed;
    if (sourceDur > 180.05) {
      state.toast('error', 'Clip is too long to reverse', 'Reverse supports source ranges up to 180 seconds. Trim or split the clip first.');
      return;
    }
    const epoch = projectEpoch;
    const projectId = project.id;
    const key = `${epoch}:${clipId}`;
    if (reverseJobs.has(key)) {
      state.toast('info', 'Already reversing this clip');
      return;
    }
    const snapshot = JSON.stringify(clip);
    const sourceMediaId = media.id;
    const baseName = media.name.replace(/\.[^.]+$/, '');
    const job = (async () => {
      try {
        const path = await reverseClipApi(media.path, clip.inPoint, sourceDur);
        if (epoch !== projectEpoch) return;
        const check = () => {
          const cur = useEditor.getState();
          if (epoch !== projectEpoch || cur.project?.id !== projectId) return null;
          const currentClip = cur.project.clips.find((c) => c.id === clipId);
          if (!currentClip || JSON.stringify(currentClip) !== snapshot) {
            cur.toast('info', 'Reverse cancelled', 'The clip changed while it was being reversed.');
            return null;
          }
          return currentClip;
        };
        if (!check()) return;
        let info: unknown;
        try {
          info = await probeMedia(path);
        } catch (error) {
          if (epoch === projectEpoch) {
            get().toast('error', 'Could not read reversed clip', error instanceof Error ? error.message : String(error));
          }
          return;
        }
        if (epoch !== projectEpoch) return;
        if (!check()) return;
        const before = get().project!;
        const predicted = getGeneratedMediaDraft(clone(before), info, `${baseName} (reversed)`);
        if (!predicted) {
          get().toast('error', 'Could not read reversed clip');
          return;
        }
        let generatedAdded = false;
        const applied = applyMutation(
          (draft) => {
            const target = draft.clips.find((c) => c.id === clipId);
            if (!target || JSON.stringify(target) !== snapshot) return;
            if (!draft.media.some((m) => m.id === sourceMediaId) && !media) return;
            const exists = draft.media.some((m) => m.path.toLowerCase() === predicted.path.toLowerCase());
            let generated = draft.media.find((m) => m.path.toLowerCase() === predicted.path.toLowerCase());
            if (!generated) {
              generated = predicted;
              draft.media.push(generated);
              generatedAdded = true;
            }
            target.mediaId = generated.id;
            target.inPoint = 0;
            target.textOverlayPath = null;
          },
          'Reverse clip'
        );
        if (applied) {
          if (generatedAdded) hydrateMediaCaches(get().project!);
          set({ selection: [clipId], selectedTrackId: track.id });
          get().toast('success', 'Clip reversed', 'The reversed media was added to your project media.');
        }
      } catch (error) {
        if (epoch === projectEpoch) {
          get().toast('error', 'Could not reverse clip', error instanceof Error ? error.message : String(error));
        }
      } finally {
        reverseJobs.delete(key);
      }
    })();
    reverseJobs.set(key, job);
    await job;
  },

  freezeFrameClip: async (clipId) => {
    const state = get();
    const project = state.project;
    if (!project) return;
    const clip = project.clips.find((c) => c.id === clipId);
    if (!clip) return;
    const track = trackForClip(project, clip);
    const media = mediaForClip(project, clip);
    if (!track || track.locked) {
      state.toast('warning', 'Track is locked', 'Unlock the track before freezing a frame.');
      return;
    }
    if (clip.kind !== 'video' || !media) {
      state.toast('info', 'Freeze frame works on video clips');
      return;
    }
    const epoch = projectEpoch;
    const projectId = project.id;
    const key = `${epoch}:${clipId}`;
    if (freezeJobs.has(key)) {
      state.toast('info', 'Already capturing a frame for this clip');
      return;
    }
    const snapshot = JSON.stringify(clip);
    const sourceDur = clip.duration * clip.speed;
    const relative = state.time >= clip.start && state.time <= clip.start + clip.duration ? state.time - clip.start : clip.duration * 0.5;
    const sourceTime = clamp(clip.inPoint + relative * clip.speed, clip.inPoint, clip.inPoint + sourceDur);
    const baseName = media.name.replace(/\.[^.]+$/, '');
    const job = (async () => {
      try {
        const framePath = await extractFrame(media.path, sourceTime);
        if (epoch !== projectEpoch) return;
        const check = () => {
          const cur = useEditor.getState();
          if (epoch !== projectEpoch || cur.project?.id !== projectId) return null;
          const currentClip = cur.project.clips.find((c) => c.id === clipId);
          if (!currentClip || JSON.stringify(currentClip) !== snapshot) {
            cur.toast('info', 'Freeze cancelled', 'The clip changed while the frame was being captured.');
            return null;
          }
          return currentClip;
        };
        if (!check()) return;
        let info: unknown;
        try {
          info = await probeMedia(framePath);
        } catch (error) {
          if (epoch === projectEpoch) {
            get().toast('error', 'Could not read captured frame', error instanceof Error ? error.message : String(error));
          }
          return;
        }
        if (epoch !== projectEpoch) return;
        if (!check()) return;
        const predicted = getGeneratedMediaDraft(clone(get().project!), info, `${baseName} (freeze)`);
        if (!predicted || predicted.kind !== 'image') {
          get().toast('error', 'Could not read captured frame');
          return;
        }
        let generatedAdded = false;
        const applied = applyMutation(
          (draft) => {
            const targetIndex = draft.clips.findIndex((c) => c.id === clipId);
            const target = draft.clips[targetIndex];
            if (!target || JSON.stringify(target) !== snapshot) return;
            let generated = draft.media.find((m) => m.path.toLowerCase() === predicted.path.toLowerCase());
            if (!generated) {
              generated = predicted;
              draft.media.push(generated);
              generatedAdded = true;
            }
            const next = normalizeClip(
              {
                ...clone(target),
                kind: 'image',
                mediaId: generated.id,
                inPoint: 0,
                speed: 1,
                volume: 0,
                muted: true,
                audioFadeIn: 0,
                audioFadeOut: 0,
                textOverlayPath: null,
              },
              track.id
            );
            next.textData = undefined;
            next.shapeData = undefined;
            next.overlayKind = undefined;
            draft.clips[targetIndex] = fitClipToMedia(next, generated);
          },
          'Freeze frame'
        );
        if (applied) {
          if (generatedAdded) hydrateMediaCaches(get().project!);
          set({ selection: [clipId], selectedTrackId: track.id });
          get().toast('success', 'Freeze frame applied', 'The video clip now holds on a still image you can trim.');
        }
      } catch (error) {
        if (epoch === projectEpoch) {
          get().toast('error', 'Could not freeze frame', error instanceof Error ? error.message : String(error));
        }
      } finally {
        freezeJobs.delete(key);
      }
    })();
    freezeJobs.set(key, job);
    await job;
  },

  flushOverlaysNow: async () => {
    await flushOverlaysInternal();
  },

  importSubtitles: (cues) => {
    const state = get();
    const project = state.project;
    if (!project || cues.length === 0) return 0;
    let added = 0;
    applyMutation(
      (draft) => {
        let track = draft.tracks.find((t) => t.kind === 'text' && t.name.toLowerCase().includes('subtitle'));
        if (!track) {
          track = {
            id: newId(),
            kind: 'text',
            name: 'Subtitles',
            locked: false,
            hidden: false,
            muted: false,
            volume: 1,
            height: TRACK_DEFAULT_HEIGHT.text,
          };
          draft.tracks = [track, ...draft.tracks];
        }
        const defaults = createClipDefaults('text');
        const subPreset = TEXT_PRESETS.find((p) => p.id === 'subtitle') ?? TEXT_PRESETS[0];
        for (const cue of cues) {
          const dur = Math.max(0.2, round(cue.end - cue.start, 3));
          const textData = clone(subPreset.style);
          textData.text = cue.text;
          const clip: Clip = {
            ...defaults,
            id: newId(),
            trackId: track.id,
            kind: 'text',
            name: cue.text.split('\n')[0].slice(0, 28) || 'Subtitle',
            start: round(Math.max(0, cue.start), 3),
            duration: dur,
            overlayKind: 'text',
            textData,
            transform: { x: 0, y: Math.round(draft.settings.height * 0.34), scale: 1, rotation: 0 },
          };
          draft.clips.push(clip);
          added += 1;
        }
      },
      'Import subtitles',
      { overlay: true }
    );
    if (added > 0) state.toast('success', `Imported ${added} subtitle${added === 1 ? '' : 's'}`);
    return added;
  },

  enhanceClipAudio: async (clipId) => {
    const state = get();
    const project = state.project;
    if (!project) return;
    if (!isTauri()) {
      state.toast('warning', 'Desktop app required', 'Audio enhancement uses bundled FFmpeg.');
      return;
    }
    const clip = project.clips.find((c) => c.id === clipId);
    const media = clip ? mediaForClip(project, clip) : null;
    if (!clip || !media) return;
    set({ busyLabel: 'Enhancing voice…' });
    try {
      const outPath = await enhanceAudio(media.path);
      const info = await probeMedia(outPath);
      const enhancedMedia = normalizeMedia(info, project.media.length);
      if (!enhancedMedia) throw new Error('Could not read enhanced audio');
      enhancedMedia.name = `${basenameNoExt(media.name)} (Enhanced).m4a`;
      applyMutation((draft) => {
        draft.media.push(enhancedMedia);
        const target = draft.clips.find((c) => c.id === clipId);
        if (!target) return;
        if (target.kind === 'audio') {
          target.mediaId = enhancedMedia.id;
          target.name = enhancedMedia.name;
        } else if (target.kind === 'video') {
          target.muted = true;
          let audioTrack = draft.tracks.find((t) => t.kind === 'audio' && !t.locked);
          if (!audioTrack) {
            audioTrack = {
              id: newId(),
              kind: 'audio',
              name: pickTrackName(draft.tracks, 'audio'),
              locked: false,
              hidden: false,
              muted: false,
              volume: 1,
              height: TRACK_DEFAULT_HEIGHT.audio,
            };
            draft.tracks.push(audioTrack);
          }
          const defaults = createClipDefaults('audio');
          draft.clips.push({
            ...defaults,
            id: newId(),
            trackId: audioTrack.id,
            kind: 'audio',
            mediaId: enhancedMedia.id,
            name: enhancedMedia.name,
            start: target.start,
            duration: target.duration,
            inPoint: target.inPoint,
            speed: target.speed,
          });
        }
      }, 'Enhance audio');
      if (get().project) hydrateMediaCaches(get().project!, { missingOnly: true });
      get().toast('success', 'Voice enhanced', 'Noise reduction, compression & loudness applied.');
    } catch (error) {
      get().toast('error', 'Audio enhancement failed', error instanceof Error ? error.message : String(error));
    } finally {
      set({ busyLabel: null });
    }
  },

  normalizeClipAudio: async (clipId) => {
    const state = get();
    const project = state.project;
    if (!project) return;
    if (!isTauri()) {
      state.toast('warning', 'Desktop app required', 'Audio normalization uses bundled FFmpeg.');
      return;
    }
    const clip = project.clips.find((c) => c.id === clipId);
    const media = clip ? mediaForClip(project, clip) : null;
    if (!clip || !media) return;
    set({ busyLabel: 'Normalizing audio…' });
    try {
      const outPath = await normalizeAudio(media.path);
      const info = await probeMedia(outPath);
      const normMedia = normalizeMedia(info, project.media.length);
      if (!normMedia) throw new Error('Could not read normalized audio');
      normMedia.name = `${basenameNoExt(media.name)} (Normalized).m4a`;
      applyMutation((draft) => {
        draft.media.push(normMedia);
        const target = draft.clips.find((c) => c.id === clipId);
        if (!target) return;
        if (target.kind === 'audio') {
          target.mediaId = normMedia.id;
          target.name = normMedia.name;
        } else if (target.kind === 'video') {
          target.muted = true;
          let audioTrack = draft.tracks.find((t) => t.kind === 'audio' && !t.locked);
          if (!audioTrack) {
            audioTrack = {
              id: newId(),
              kind: 'audio',
              name: pickTrackName(draft.tracks, 'audio'),
              locked: false,
              hidden: false,
              muted: false,
              volume: 1,
              height: TRACK_DEFAULT_HEIGHT.audio,
            };
            draft.tracks.push(audioTrack);
          }
          const defaults = createClipDefaults('audio');
          draft.clips.push({
            ...defaults,
            id: newId(),
            trackId: audioTrack.id,
            kind: 'audio',
            mediaId: normMedia.id,
            name: normMedia.name,
            start: target.start,
            duration: target.duration,
            inPoint: target.inPoint,
            speed: target.speed,
          });
        }
      }, 'Normalize audio');
      if (get().project) hydrateMediaCaches(get().project!, { missingOnly: true });
      get().toast('success', 'Audio normalized', 'Target loudness -14 LUFS applied.');
    } catch (error) {
      get().toast('error', 'Normalization failed', error instanceof Error ? error.message : String(error));
    } finally {
      set({ busyLabel: null });
    }
  },
  startExport: async (range) => {
    const initial = get();
    if (initial.exporting) return;
    if (!initial.project) {
      initial.toast('warning', 'No project is open');
      return;
    }
    if (!isTauri()) {
      initial.toast('warning', 'Desktop app required', 'Export needs the VC-Video Editor desktop app with bundled FFmpeg.');
      return;
    }
    const epoch = projectEpoch;
    try {
      await flushOverlaysInternal();
    } catch {
      /* issue check below reports the failure */
    }
    const state = get();
    if (epoch !== projectEpoch || !state.project) return;
    const project = state.project;
    const issue = exportIssue(project);
    if (issue) {
      state.toast('error', 'Cannot export yet', issue);
      return;
    }
    const exportSettings = normalizeExportSettings(project.exportSettings);
    const format = exportSettings.format;
    const baseName = sanitizeFileName(
      (exportSettings.fileName || project.name || 'Untitled Project').replace(/\.[A-Za-z0-9]{2,5}$/, '')
    ) || 'Untitled Project';
    const fileName = `${baseName}.${format}`;
    const dir = state.settings.defaultExportDir.trim() || (state.projectPath ? dirname(state.projectPath) : '');
    const defaultPath = dir ? joinPath(dir, fileName) : fileName;
    let outputPath: string | null = null;
    try {
      outputPath = await pickExportPath(defaultPath, format, 'Export Video');
    } catch (error) {
      state.toast('error', 'Could not open export dialog', error instanceof Error ? error.message : String(error));
      return;
    }
    if (!outputPath) return;
    if (epoch !== projectEpoch) return;
    if (!/\.[A-Za-z0-9]{2,5}$/.test(outputPath)) outputPath = `${outputPath}.${format}`;
    const latest = get();
    if (latest.exporting || epoch !== projectEpoch || !latest.project) return;
    const jobId = newId();
    const qualityOption = QUALITY_OPTIONS.find((q) => q.value === exportSettings.quality);
    const crf = exportSettings.rateControl === 'quality' ? exportSettings.crf : (qualityOption?.crf ?? exportSettings.crf);
    const exportProject = clone(latest.project);
    if (range && Number.isFinite(range.start) && Number.isFinite(range.end) && range.end > range.start + 0.05) {
      const rStart = Math.max(0, range.start);
      const rEnd = range.end;
      exportProject.clips = exportProject.clips
        .filter((c) => c.start + c.duration > rStart + 0.01 && c.start < rEnd - 0.01)
        .map((c) => {
          const cStart = Math.max(c.start, rStart);
          const cEnd = Math.min(c.start + c.duration, rEnd);
          const cutHead = cStart - c.start;
          return {
            ...c,
            start: round(cStart - rStart, 4),
            duration: round(Math.max(0.05, cEnd - cStart), 4),
            inPoint: c.kind === 'video' || c.kind === 'audio' ? round(c.inPoint + cutHead * (c.speed || 1), 4) : c.inPoint,
          };
        });
    }
    const req = {
      jobId,
      outputPath,
      format,
      codec: exportSettings.codec,
      quality: exportSettings.quality,
      crf,
      bitrateKbps: exportSettings.rateControl === 'bitrate' ? exportSettings.bitrateKbps : null,
      preset: exportSettings.preset,
      hardware: latest.settings.hardwareEncoding ? exportSettings.hardware : 'none',
      audioCodec: exportSettings.audioCodec,
      audioBitrateKbps: exportSettings.audioBitrateKbps,
      project: exportProject,
    };
    set({
      exporting: true,
      exportJobId: jobId,
      exportProgress: null,
      exportDone: null,
      playing: false,
    });
    try {
      const outcome = await runExport(req);
      const baseDone = {
        jobId,
        outputPath: outcome.outputPath || outputPath,
        encoder: outcome.encoder || '',
        elapsedMs: outcome.elapsedMs || 0,
        fileSize: outcome.fileSize || 0,
      };
      if (outcome.cancelled) {
        finishExport({ ...baseDone, success: false, cancelled: true, error: null });
      } else {
        finishExport({ ...baseDone, success: true, cancelled: false, error: null });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!finishedJobs.has(jobId)) {
        finishExport({
          jobId,
          success: false,
          cancelled: false,
          outputPath: outputPath || '',
          error: message,
          encoder: '',
          elapsedMs: 0,
          fileSize: 0,
        });
      }
    }
  },

  cancelCurrentExport: async () => {
    const state = get();
    const jobId = state.exportJobId;
    if (!jobId || !state.exporting) return;
    try {
      const accepted = await cancelExport(jobId);
      if (accepted) {
        state.toast('info', 'Cancelling export', 'Stopping the encoder and cleaning up the partial file…');
      }
    } catch (error) {
      state.toast('error', 'Could not cancel export', error instanceof Error ? error.message : String(error));
    }
  },

  dismissExportDone: () => set({ exportDone: null }),
}));
