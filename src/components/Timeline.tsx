import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  AudioLines,
  Bookmark,
  Copy,
  CopyPlus,
  Eye,
  EyeOff,
  Film,
  Layers,
  Link2,
  Lock,
  LockOpen,
  Magnet,
  Maximize,
  Music,
  Pause,
  Play,
  Plus,
  Redo2,
  Scissors,
  Shapes,
  Sparkles,
  Sticker,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Unlink,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
  ChevronDown,
} from 'lucide-react';
import type { Clip, MediaItem, Project, Track, TrackKind } from '../types';
import {
  BASE_DURATION,
  MAX_TRACK_HEIGHT,
  MIN_TRACK_HEIGHT,
  TEXT_PRESETS,
  TRACK_COLORS,
  TRACK_KIND_LABEL,
  TRANSITION_MAP,
} from '../constants';
import { endDrag, hasDragPayload, peekDragPayload, readDragPayload, type DragPayload } from '../lib/dnd';
import { fileUrl } from '../lib/tauri';
import {
  clamp,
  formatClock,
  formatTimecode,
  projectDuration,
  round,
  snapTime,
} from '../lib/utils';
import { useEditor } from '../store/useEditor';

const HEADER_W = 168;
const RULER_H = 26;
const MIN_CLIP_SEC = 0.05;
const RULER_STEPS = [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600];

function rulerStep(pps: number): number {
  for (const s of RULER_STEPS) if (s * pps >= 82) return s;
  return RULER_STEPS[RULER_STEPS.length - 1];
}

function rulerLabel(t: number, step: number): string {
  if (step >= 60) return formatClock(t);
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  if (step >= 1) return `${m}:${String(Math.round(s)).padStart(2, '0')}`;
  const digits = step < 0.1 ? 2 : 1;
  return `${m}:${s.toFixed(digits).padStart(digits + 3, '0')}`;
}

function kindColor(kind: Clip['kind'], clip: Clip): string {
  if (kind === 'video') return TRACK_COLORS.video;
  if (kind === 'audio') return TRACK_COLORS.audio;
  if (kind === 'image') return '126, 196, 255';
  if (clip.overlayKind === 'sticker') return '244, 114, 182';
  if (clip.overlayKind === 'shape') return '255, 166, 87';
  return TRACK_COLORS.text;
}

function ClipIcon({ clip, size = 12 }: { clip: Clip; size?: number }) {
  if (clip.kind === 'video') return <Film size={size} />;
  if (clip.kind === 'audio') return <Music size={size} />;
  if (clip.kind === 'image') return <Layers size={size} />;
  if (clip.overlayKind === 'sticker') return <Sticker size={size} />;
  if (clip.overlayKind === 'shape') return <Shapes size={size} />;
  return <Type size={size} />;
}

function trackIcon(kind: TrackKind) {
  if (kind === 'video') return <Film size={13} />;
  if (kind === 'audio') return <AudioLines size={13} />;
  if (kind === 'overlay') return <Layers size={13} />;
  return <Type size={13} />;
}

interface LaneCut {
  left: Clip;
  right: Clip;
  center: number;
  active: boolean;
}

function isVisualClip(clip: Clip): boolean {
  return clip.kind === 'video' || clip.kind === 'image' || clip.kind === 'text';
}

function trackCuts(clips: Clip[], trackId: string): LaneCut[] {
  const ordered = clips.filter((c) => c.trackId === trackId).sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
  const cuts: LaneCut[] = [];
  for (let i = 0; i < ordered.length - 1; i++) {
    const left = ordered[i];
    const right = ordered[i + 1];
    if (!isVisualClip(left) || !isVisualClip(right)) continue;
    const leftEnd = left.start + left.duration;
    const gap = right.start - leftEnd;
    if (gap > 0.0015 || gap < -Math.min(left.duration, right.duration) - 0.0015) continue;
    const active = !!right.transitionIn;
    const d = active ? right.transitionIn!.duration : 0;
    cuts.push({ left, right, center: active ? right.start + d / 2 : leftEnd, active });
  }
  return cuts;
}

function trackAcceptsClip(track: Track, clip: Clip): boolean {
  if (clip.kind === 'audio') return track.kind === 'audio';
  if (clip.kind === 'text') return track.kind === 'text' || track.kind === 'overlay';
  return track.kind === 'video';
}

function payloadDuration(payload: DragPayload, project: Project): number {
  if (payload.kind === 'media') {
    const media = project.media.find((m) => m.id === payload.mediaId);
    if (!media) return BASE_DURATION.video;
    if (media.kind === 'image') return BASE_DURATION.image;
    return media.duration > 0 ? media.duration : BASE_DURATION[media.kind] || BASE_DURATION.video;
  }
  if (payload.kind === 'textPreset') {
    return TEXT_PRESETS.find((p) => p.id === payload.presetId)?.duration || BASE_DURATION.text;
  }
  if (payload.kind === 'sticker' || payload.kind === 'shape') return BASE_DURATION.shape;
  return 0;
}

function WaveShape({ samples, clip, media }: { samples?: number[]; clip: Clip; media?: MediaItem }) {
  const path = useMemo(() => {
    const N = 100;
    const top: string[] = [];
    const bot: string[] = [];
    const total = media?.duration || clip.duration * (clip.speed || 1) || 1;
    const start = clip.inPoint / total;
    const span = Math.min(1 - start, Math.max(0.001, (clip.duration * (clip.speed || 1)) / total));
    for (let i = 0; i < N; i++) {
      const x = (i / (N - 1)) * 100;
      let v = 0;
      if (samples && samples.length) {
        const idx = clamp(Math.floor((start + (i / (N - 1)) * span) * (samples.length - 1)), 0, samples.length - 1);
        v = clamp(Math.abs(samples[idx] || 0), 0, 1);
      } else {
        v = 0.18 + 0.14 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.43));
      }
      const h = 2 + v * 24;
      top.push(`${x.toFixed(2)},${(16 - h).toFixed(2)}`);
      bot.unshift(`${x.toFixed(2)},${(16 + h).toFixed(2)}`);
    }
    return `M0,16 L${top.join(' L')} L${bot.join(' L')} Z`;
  }, [samples, clip.inPoint, clip.duration, clip.speed, media?.duration]);

  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-55" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
      <path d={path} fill="rgba(9,24,26,0.75)" stroke="rgba(190,255,244,0.65)" strokeWidth="0.35" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

interface ClipMenuState {
  x: number;
  y: number;
  clipId: string;
}

function TrackHeader({
  track,
  project,
  selected,
  highest,
  lowest,
}: {
  track: Track;
  project: Project;
  selected: boolean;
  highest: boolean;
  lowest: boolean;
}) {
  const updateTrack = useEditor((s) => s.updateTrack);
  const removeTrack = useEditor((s) => s.removeTrack);
  const moveTrack = useEditor((s) => s.moveTrack);
  const selectTrack = useEditor((s) => s.selectTrack);
  const addTrack = useEditor((s) => s.addTrack);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(track.name);

  useEffect(() => {
    if (!editing) setDraft(track.name);
  }, [track.name, editing]);

  const startResize = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const startY = e.clientY;
    const startH = track.height;
    let moved = false;
    const move = (ev: PointerEvent) => {
      if (!moved) {
        moved = true;
        useEditor.getState().beginTx('Resize track');
      }
      updateTrack(track.id, { height: clamp(Math.round(startH + (ev.clientY - startY)), MIN_TRACK_HEIGHT, MAX_TRACK_HEIGHT) });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (moved) useEditor.getState().endTx();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const rgb = TRACK_COLORS[track.kind];

  return (
    <div
      className={`group relative flex shrink-0 items-center gap-1.5 border-b border-line px-2 transition-colors ${
        selected ? 'bg-accent/[0.09]' : 'bg-panel hover:bg-elev/60'
      }`}
      style={{ height: track.height }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button, input')) return;
        selectTrack(track.id);
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        useEditor.getState().setModal({ type: 'confirm', title: `Delete "${track.name}" track?`, message: 'Clips on this track will be removed too. You can undo this action.', confirmLabel: 'Delete track', danger: true, onConfirm: () => removeTrack(track.id) });
      }}
    >
      <div className="absolute bottom-0 left-0 top-0 w-[3px]" style={{ background: `rgb(${rgb})`, opacity: selected ? 1 : 0.72 }} />
      <div className="ml-1 flex h-7 w-6 shrink-0 items-center justify-center rounded-md" style={{ background: `rgba(${rgb},0.16)`, color: `rgb(${rgb})` }}>
        {trackIcon(track.kind)}
      </div>
      <div className="min-w-0 flex-1">
        {editing ? (
          <input
            autoFocus
            className="input h-5 w-full px-1 text-[10.5px]"
            value={draft}
            maxLength={40}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => {
              setEditing(false);
              const v = draft.trim();
              if (v && v !== track.name) updateTrack(track.id, { name: v });
              else setDraft(track.name);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              if (e.key === 'Escape') {
                setDraft(track.name);
                setEditing(false);
              }
              e.stopPropagation();
            }}
          />
        ) : (
          <div
            className="truncate text-[11px] font-semibold leading-tight"
            title={`${track.name} · double-click to rename`}
            onDoubleClick={(e) => {
              e.stopPropagation();
              setEditing(true);
            }}
          >
            {track.name}
          </div>
        )}
        <div className="mt-0.5 truncate text-[9px] uppercase tracking-wider text-faint">
          {track.locked ? 'Locked' : TRACK_KIND_LABEL[track.kind]}
          {!selected && ''}
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-0.5">
        <div className="flex items-center">
          <button
            type="button"
            className={`icon-btn h-[19px] w-[19px] ${track.hidden ? 'text-warn' : ''}`}
            title={track.hidden ? 'Show track' : 'Hide track'}
            onClick={(e) => {
              e.stopPropagation();
              updateTrack(track.id, { hidden: !track.hidden });
            }}
          >
            {track.hidden ? <EyeOff size={11} /> : <Eye size={11} />}
          </button>
          {track.kind === 'audio' || track.kind === 'video' ? (
            <>
              <button
                type="button"
                className={`icon-btn h-[19px] w-[19px] text-[9.5px] font-bold ${track.solo ? 'bg-accent/20 text-accent' : ''}`}
                title={track.solo ? 'Unsolo track' : 'Solo track'}
                onClick={(e) => {
                  e.stopPropagation();
                  updateTrack(track.id, { solo: !track.solo });
                }}
              >
                S
              </button>
              <button
                type="button"
                className={`icon-btn h-[19px] w-[19px] ${track.muted ? 'text-danger' : ''}`}
                title={track.muted ? 'Unmute track' : 'Mute track'}
                onClick={(e) => {
                  e.stopPropagation();
                  updateTrack(track.id, { muted: !track.muted });
                }}
              >
                {track.muted ? <VolumeX size={11} /> : <Volume2 size={11} />}
              </button>
            </>
          ) : null}
          <button
            type="button"
            className={`icon-btn h-[19px] w-[19px] ${track.locked ? 'text-accent' : ''}`}
            title={track.locked ? 'Unlock track' : 'Lock track'}
            onClick={(e) => {
              e.stopPropagation();
              updateTrack(track.id, { locked: !track.locked });
            }}
          >
            {track.locked ? <Lock size={11} /> : <LockOpen size={11} />}
          </button>
        </div>
        {selected && (
          <div className="flex items-center" onPointerDown={(e) => e.stopPropagation()}>
            <button type="button" className="icon-btn h-[18px] w-[17px]" title="Move track up" disabled={highest} onClick={() => moveTrack(track.id, -1)}>
              <ChevronDown size={10} className="rotate-180" />
            </button>
            <button type="button" className="icon-btn h-[18px] w-[17px]" title="Move track down" disabled={lowest} onClick={() => moveTrack(track.id, 1)}>
              <ChevronDown size={10} />
            </button>
            <button
              type="button"
              className="icon-btn is-danger h-[18px] w-[17px]"
              title="Add a new track"
              onClick={() => addTrack(track.kind === 'audio' ? 'audio' : track.kind === 'video' ? 'video' : track.kind)}
            >
              <Plus size={11} />
            </button>
          </div>
        )}
      </div>

      <div
        className="absolute -bottom-[3px] left-0 right-0 z-20 h-[6px] cursor-row-resize"
        title="Drag to resize track"
        onPointerDown={startResize}
      />
      {/* keep the project prop meaningful for track-type-aware callers */}
      <span className="hidden">{project.tracks.length}</span>
    </div>
  );
}

export function Timeline() {
  const project = useEditor((s) => s.project);
  const time = useEditor((s) => s.time);
  const playing = useEditor((s) => s.playing);
  const pps = useEditor((s) => s.pps);
  const snap = useEditor((s) => s.snap);
  const selection = useEditor((s) => s.selection);
  const selectedTrackId = useEditor((s) => s.selectedTrackId);
  const thumbs = useEditor((s) => s.thumbs);
  const waveforms = useEditor((s) => s.waveforms);
  const past = useEditor((s) => s.past);
  const future = useEditor((s) => s.future);
  const clipboard = useEditor((s) => s.clipboard);
  const exporting = useEditor((s) => s.exporting);
  const modal = useEditor((s) => s.modal);
  const timelineHeight = useEditor((s) => s.timelineHeight);

  const scrollRef = useRef<HTMLDivElement>(null);
  const rulerRef = useRef<HTMLDivElement>(null);
  const lanesRef = useRef<HTMLDivElement>(null);
  const headersInnerRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ left: 0, top: 0, width: 900 });
  const [hud, setHud] = useState<string | null>(null);
  const [menu, setMenu] = useState<ClipMenuState | null>(null);
  const [addMenu, setAddMenu] = useState(false);
  const [dragOverTrack, setDragOverTrack] = useState<string | null>(null);
  const [dragGhost, setDragGhost] = useState<{ trackId: string; time: number; duration: number } | null>(null);
  const [dragOverClipId, setDragOverClipId] = useState<string | null>(null);
  const [junctionDrag, setJunctionDrag] = useState<string | null>(null);
  const [moveOverTrack, setMoveOverTrack] = useState<string | null>(null);
  const scrubbing = useRef(false);
  const addRef = useRef<HTMLDivElement>(null);

  const duration = projectDuration(project);
  const fps = project?.settings.fps || 30;
  const contentW = Math.max((Math.max(duration, 1) + 5) * pps, view.width, 600);

  // Measure + keep ruler tick virtualisation in sync with scroll.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const sync = () => {
      setView({ left: el.scrollLeft, top: el.scrollTop, width: el.clientWidth });
      if (headersInnerRef.current) headersInnerRef.current.style.transform = `translateY(${-el.scrollTop}px)`;
    };
    sync();
    el.addEventListener('scroll', sync, { passive: true });
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', sync);
      ro.disconnect();
    };
  }, []);

  // Ctrl + wheel zoom around the pointer.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const st = useEditor.getState();
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const anchor = (el.scrollLeft + mx) / st.pps;
      const factor = Math.pow(1.0018, -e.deltaY);
      const next = clamp(st.pps * factor, 4, 600);
      st.setPps(next);
      requestAnimationFrame(() => {
        el.scrollLeft = Math.max(0, anchor * next - mx);
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Follow the playhead during playback.
  useEffect(() => {
    if (!playing) return;
    const el = scrollRef.current;
    if (!el) return;
    const x = time * pps;
    const left = el.scrollLeft;
    const right = left + el.clientWidth - 48;
    if (x < left || x > right) {
      el.scrollLeft = Math.max(0, x - 64);
    }
  }, [playing, time, pps]);

  // Dismiss menus.
  useEffect(() => {
    if (!menu && !addMenu) return;
    const down = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-tl-menu]')) return;
      setMenu(null);
      setAddMenu(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(null);
        setAddMenu(false);
      }
    };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('keydown', key);
    };
  }, [menu, addMenu]);

  // Clear transient drag feedback when a drag finishes anywhere.
  useEffect(() => {
    const clear = () => {
      endDrag();
      setDragOverTrack(null);
      setDragGhost(null);
      setDragOverClipId(null);
      setJunctionDrag(null);
      setMoveOverTrack(null);
    };
    window.addEventListener('dragend', clear);
    window.addEventListener('drop', clear);
    return () => {
      window.removeEventListener('dragend', clear);
      window.removeEventListener('drop', clear);
    };
  }, []);

  const scrubFromEvent = useCallback((clientX: number) => {
    const ruler = rulerRef.current;
    if (!ruler) return;
    const rect = ruler.getBoundingClientRect();
    const t = Math.max(0, (clientX - rect.left) / useEditor.getState().pps);
    useEditor.getState().setTime(t);
  }, []);

  if (!project) return null;

  const tracks = project.tracks;
  const clips = project.clips;
  const selectedSet = new Set(selection);
  const totalHeight = tracks.reduce((s, t) => s + t.height, 0);
  const step = rulerStep(pps);
  const minorSec = step / 5;
  const minorPx = minorSec * pps;
  const showMinor = minorPx >= 6;
  const tickFrom = Math.max(0, Math.floor((Math.max(0, view.left - 120) / pps) / (showMinor ? minorSec : step)) * (showMinor ? minorSec : step));
  const tickTo = Math.min(contentW / pps, (view.left + view.width + 120) / pps);
  const ticks: { t: number; major: boolean }[] = [];
  if (showMinor) {
    const firstMajor = Math.round(tickFrom / step) * step;
    if (firstMajor - tickFrom > minorSec * 0.5) {
      for (let t = tickFrom; t < Math.min(tickTo, firstMajor); t += minorSec) ticks.push({ t, major: false });
    }
    for (let base = firstMajor; base <= tickTo + step; base += step) {
      for (let k = 0; k < 5; k++) {
        const t = base + k * minorSec;
        if (t < tickFrom - 1e-6 || t > tickTo + 1e-6) continue;
        ticks.push({ t, major: k === 0 });
      }
    }
  } else {
    const first = Math.floor(tickFrom / step) * step;
    for (let t = first; t <= tickTo + 1e-6; t += step) ticks.push({ t, major: true });
  }

  const selClips = clips.filter((c) => selectedSet.has(c.id));
  const canSplit = selClips.some((c) => time > c.start + 0.001 && time < c.start + c.duration - 0.001);
  const selectedClipTrack = selClips.length ? tracks.find((t) => t.id === selClips[0].trackId) : null;
  const selectedLocked = selectedClipTrack?.locked;

  const fitTimeline = () => {
    const el = scrollRef.current;
    if (!el) return;
    const usable = Math.max(200, el.clientWidth - 64);
    useEditor.getState().setPps(clamp(usable / Math.max(duration, 2), 4, 600));
    el.scrollLeft = 0;
  };

  /* ------------------------- Clip gestures ------------------------- */

  const startClipGesture = (
    e: ReactPointerEvent<HTMLDivElement>,
    clip: Clip,
    track: Track,
    gesture: 'move' | 'left' | 'right'
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const st = useEditor.getState();
    const proj = st.project;
    if (!proj) return;

    if (track.locked) {
      st.select([clip.id]);
      st.setModal(null);
      st.toast('warning', 'Track is locked', `Unlock "${track.name}" to edit its clips.`);
      return;
    }

    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      st.select([clip.id], true);
      return;
    }
    if (!st.selection.includes(clip.id)) st.select([clip.id]);

    const live = useEditor.getState();
    let ids: string[];
    if (gesture === 'move') {
      ids = live.selection.filter((id) => {
        const c = proj.clips.find((x) => x.id === id);
        const tr = c ? proj.tracks.find((t) => t.id === c.trackId) : null;
        return !!(c && tr && !tr.locked);
      });
      if (!ids.includes(clip.id)) ids.push(clip.id);
    } else {
      ids = [clip.id];
    }
    const moving = new Map<string, Clip>();
    for (const id of ids) {
      const c = proj.clips.find((x) => x.id === id);
      if (c) moving.set(id, c);
    }
    if (!moving.size) return;

    const anchor = moving.get(clip.id) || clip;
    const trackIndexById = new Map(proj.tracks.map((t, i) => [t.id, i]));
    const anchorTrackIdx = trackIndexById.get(anchor.trackId) ?? 0;
    const movingTrackOffsets = new Map<string, number>();
    for (const c of moving.values()) {
      const idx = trackIndexById.get(c.trackId);
      movingTrackOffsets.set(c.id, idx === undefined ? 0 : idx - anchorTrackIdx);
    }
    const startX = e.clientX;
    const startPps = live.pps;
    const label = gesture === 'move' ? (moving.size > 1 ? `Move ${moving.size} clips` : 'Move clip') : gesture === 'left' ? 'Trim clip start' : 'Trim clip end';
    let moved = false;

    const snapTargetsList: number[] = [0, st.time, projectDuration(proj)];
    for (const m of proj.markers ?? []) snapTargetsList.push(m.time);
    for (const c of proj.clips) {
      if (!moving.has(c.id)) snapTargetsList.push(c.start, c.start + c.duration);
    }

    const applyHud = (text: string) => setHud(text);
    const minDur = Math.max(MIN_CLIP_SEC, 1 / Math.max(1, fps));

    const onMove = (ev: PointerEvent) => {
      if (!moved) {
        moved = true;
        useEditor.getState().beginTx(label);
      }
      const dx = ev.clientX - startX;
      const raw = dx / startPps;
      const snapOn = useEditor.getState().snap && !ev.altKey;
      const threshold = 8 / startPps;

      if (gesture === 'move') {
        let delta = raw;
        if (snapOn) {
          let best = threshold;
          let bestDiff = 0;
          let found = false;
          for (const c of moving.values()) {
            for (const edge of [c.start + raw, c.start + c.duration + raw]) {
              for (const target of snapTargetsList) {
                const d = Math.abs(target - edge);
                if (d <= best) {
                  best = d;
                  bestDiff = target - edge;
                  found = true;
                }
              }
            }
          }
          if (found) delta += bestDiff;
        }
        const minStart = Math.min(...Array.from(moving.values()).map((c) => c.start));
        delta = Math.max(delta, -minStart);

        // Cross-track move: follow the lane under the pointer, preserving each clip's track offset.
        const hit = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null;
        const laneEl = hit?.closest('[data-track-id]') as HTMLElement | null;
        const hoverLaneId = laneEl?.dataset.trackId || null;
        let resolvedTracks: Map<string, string> | null = null;
        if (hoverLaneId) {
          const destAnchorIdx = trackIndexById.get(hoverLaneId);
          if (destAnchorIdx !== undefined) {
            const plan = new Map<string, string>();
            let ok = true;
            for (const c of moving.values()) {
              const destIdx = destAnchorIdx + (movingTrackOffsets.get(c.id) ?? 0);
              const dest = proj.tracks[destIdx];
              if (!dest || dest.locked || !trackAcceptsClip(dest, c)) {
                ok = false;
                break;
              }
              plan.set(c.id, dest.id);
            }
            if (ok) resolvedTracks = plan;
          }
        }
        const resolvedAnchorTrack = resolvedTracks?.get(anchor.id) ?? null;
        setMoveOverTrack((cur) => (cur === resolvedAnchorTrack ? cur : resolvedAnchorTrack));

        const patches: { id: string; patch: Partial<Clip> }[] = [];
        for (const c of moving.values()) {
          const nextStart = round(Math.max(0, c.start + delta), 6);
          const nextTrackId = resolvedTracks?.get(c.id);
          const patch: Partial<Clip> = {};
          if (Math.abs(nextStart - c.start) > 1e-7) patch.start = nextStart;
          if (nextTrackId) patch.trackId = nextTrackId;
          if (Object.keys(patch).length) patches.push({ id: c.id, patch });
        }
        if (patches.length) {
          useEditor.getState().updateClips(patches, label);
          const ns = Math.max(0, anchor.start + delta);
          applyHud(`${moving.size > 1 ? `${moving.size} clips · ` : ''}${formatTimecode(ns, fps)} → ${formatTimecode(ns + anchor.duration, fps)}`);
        }
      } else if (gesture === 'left') {
        const orig = anchor;
        const speed = orig.speed || 1;
        const timed = orig.kind === 'video' || orig.kind === 'audio';
        const media = proj.media.find((m) => m.id === orig.mediaId);
        const maxStart = orig.start + orig.duration - minDur;
        let minStart = timed ? orig.start - orig.inPoint / speed : 0;
        if (timed && media && media.duration > 0) {
          // never pull the source before 0 (already encoded in minStart)
        }
        minStart = Math.max(0, minStart);
        let nextStart = orig.start + raw;
        if (snapOn) nextStart = snapTime(nextStart, snapTargetsList, startPps, true, 8).time;
        nextStart = clamp(nextStart, minStart, maxStart);
        const nextDur = Math.max(minDur, orig.start + orig.duration - nextStart);
        const nextIn = timed ? Math.max(0, orig.inPoint + (nextStart - orig.start) * speed) : orig.inPoint;
        if (Math.abs(nextStart - orig.start) > 1e-7) {
          const patch: Partial<Clip> = { start: round(nextStart, 6), duration: round(nextDur, 6) };
          if (timed) patch.inPoint = round(nextIn, 6);
          if (orig.transitionIn) patch.transitionIn = { ...orig.transitionIn, duration: Math.min(orig.transitionIn.duration, nextDur) };
          if (orig.transitionOut) patch.transitionOut = { ...orig.transitionOut, duration: Math.min(orig.transitionOut.duration, nextDur) };
          useEditor.getState().updateClips([{ id: orig.id, patch }], label);
          applyHud(`${formatTimecode(nextStart, fps)} → ${formatTimecode(nextStart + nextDur, fps)} · ${nextDur.toFixed(2)}s`);
        }
      } else {
        const orig = anchor;
        const speed = orig.speed || 1;
        const timed = orig.kind === 'video' || orig.kind === 'audio';
        const media = proj.media.find((m) => m.id === orig.mediaId);
        const minEnd = orig.start + minDur;
        let maxEnd = orig.start + 12 * 3600;
        if (timed && media && media.duration > 0) {
          maxEnd = orig.start + Math.max(minDur, (media.duration - orig.inPoint) / speed);
        }
        let nextEnd = orig.start + orig.duration + raw;
        if (snapOn) nextEnd = snapTime(nextEnd, snapTargetsList, startPps, true, 8).time;
        nextEnd = clamp(nextEnd, minEnd, maxEnd);
        const nextDur = Math.max(minDur, nextEnd - orig.start);
        if (Math.abs(nextEnd - orig.start - orig.duration) > 1e-7) {
          const patch: Partial<Clip> = { duration: round(nextDur, 6) };
          if (orig.transitionIn) patch.transitionIn = { ...orig.transitionIn, duration: Math.min(orig.transitionIn.duration, nextDur) };
          if (orig.transitionOut) patch.transitionOut = { ...orig.transitionOut, duration: Math.min(orig.transitionOut.duration, nextDur) };
          useEditor.getState().updateClips([{ id: orig.id, patch }], label);
          applyHud(`${formatTimecode(orig.start, fps)} → ${formatTimecode(orig.start + nextDur, fps)} · ${nextDur.toFixed(2)}s`);
        }
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (moved) useEditor.getState().endTx();
      setHud(null);
      setMoveOverTrack(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const onClipContext = (e: React.MouseEvent, clip: Clip) => {
    e.preventDefault();
    e.stopPropagation();
    const st = useEditor.getState();
    if (!st.selection.includes(clip.id)) st.select([clip.id]);
    setMenu({ x: Math.min(e.clientX, window.innerWidth - 220), y: Math.min(e.clientY, window.innerHeight - 340), clipId: clip.id });
  };

  const onLaneDrop = (e: DragEvent<HTMLDivElement>, track: Track) => {
    e.preventDefault();
    const payload = readDragPayload(e.dataTransfer);
    setDragOverTrack(null);
    setDragGhost(null);
    setDragOverClipId(null);
    setJunctionDrag(null);
    endDrag();
    if (!payload) return;
    const st = useEditor.getState();
    const proj = st.project;
    if (!proj) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const rawT = Math.max(0, (e.clientX - rect.left) / pps);
    const snapped = snapTime(rawT, [0, st.time, duration], pps, st.snap).time;

    if (payload.kind === 'transition') {
      let best: { cut: LaneCut; dist: number } | null = null;
      for (const cut of trackCuts(proj.clips, track.id)) {
        const dist = Math.abs(cut.center - rawT) * pps;
        if (!best || dist < best.dist) best = { cut, dist };
      }
      if (best && best.dist <= 64) {
        st.applyTransitionAtCut(best.cut.left.id, best.cut.right.id, payload.transition, payload.duration);
      } else {
        st.toast('info', 'Drop on a cut', 'Drop the transition on the marker between two touching clips.');
      }
      return;
    }

    if (payload.kind === 'effect') {
      const target = proj.clips.find((c) => c.trackId === track.id && rawT >= c.start && rawT <= c.start + c.duration);
      if (!target) {
        st.toast('info', 'Drop an effect on a clip', 'Drop the effect directly onto a clip on the timeline.');
        return;
      }
      st.applyEffectToClip(target.id, payload.effect);
      return;
    }

    if (track.locked) {
      st.toast('warning', 'Track is locked', `Unlock "${track.name}" before dropping here.`);
      return;
    }

    if (payload.kind === 'media') {
      const media = proj.media.find((m) => m.id === payload.mediaId);
      if (!media) return;
      const compatible = media.kind === 'audio' ? track.kind === 'audio' : track.kind === 'video';
      if (compatible) st.addMediaToTimeline(media.id, snapped, track.id);
      else st.addMediaToTimeline(media.id, snapped);
      return;
    }

    if (payload.kind === 'textPreset') {
      st.addTextPreset(payload.presetId, {
        start: snapped,
        trackId: track.kind === 'text' ? track.id : undefined,
      });
      return;
    }

    if (payload.kind === 'shape' || payload.kind === 'sticker') {
      st.addShapeClip(payload.data, payload.kind, payload.name, {
        start: snapped,
        trackId: track.kind === 'overlay' ? track.id : undefined,
      });
    }
  };

  const menuClip = menu ? clips.find((c) => c.id === menu.clipId) || null : null;
  const menuMedia = menuClip?.mediaId ? project.media.find((m) => m.id === menuClip.mediaId) : undefined;

  return (
    <section
      className="flex shrink-0 flex-col border-t border-line bg-panel"
      style={{ height: timelineHeight }}
    >
      {/* Toolbar */}
      <div className="flex h-[38px] shrink-0 items-center gap-1.5 border-b border-line bg-panel/95 px-2.5">
        <div className="flex shrink-0 items-center gap-1.5 pr-1">
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">Timeline</span>
          <span className="chip h-[19px] px-1.5 text-[9.5px]">{clips.length} clip{clips.length === 1 ? '' : 's'}</span>
          <span className="hidden text-[10px] text-faint xl:inline">{formatTimecode(duration, fps)}</span>
        </div>
        <div className="h-4 w-px shrink-0 bg-line" />

        <div className="flex shrink-0 items-center gap-0.5">
          <button type="button" className="icon-btn h-7 w-7" title="Undo (Ctrl+Z)" disabled={!past.length || exporting} onClick={() => useEditor.getState().undo()}>
            <Undo2 size={14} />
          </button>
          <button type="button" className="icon-btn h-7 w-7" title="Redo (Ctrl+Shift+Z)" disabled={!future.length || exporting} onClick={() => useEditor.getState().redo()}>
            <Redo2 size={14} />
          </button>
        </div>
        <div className="h-4 w-px shrink-0 bg-line" />
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            className={`icon-btn h-7 w-7 ${canSplit ? 'text-ink' : ''}`}
            title="Split clip at playhead (Ctrl+B)"
            disabled={!canSplit || exporting}
            onClick={() => useEditor.getState().splitAtPlayhead()}
          >
            <Scissors size={14} />
          </button>
          <button
            type="button"
            className="icon-btn h-7 w-7"
            title="Duplicate selected (Ctrl+D)"
            disabled={!selection.length || exporting}
            onClick={() => useEditor.getState().duplicateSelection()}
          >
            <CopyPlus size={14} />
          </button>
          <button type="button" className="icon-btn h-7 w-7" title="Copy selected (Ctrl+C)" disabled={!selection.length} onClick={() => useEditor.getState().copySelection()}>
            <Copy size={13} />
          </button>
          <button type="button" className="icon-btn h-7 w-7" title="Paste at playhead (Ctrl+V)" disabled={!clipboard} onClick={() => useEditor.getState().pasteAtPlayhead()}>
            <Layers size={13} />
          </button>
          <button
            type="button"
            className="icon-btn is-danger h-7 w-7"
            title="Delete selected (Del)"
            disabled={!selection.length || exporting}
            onClick={() => useEditor.getState().deleteSelection(false)}
          >
            <Trash2 size={14} />
          </button>
        </div>
        <div className="h-4 w-px shrink-0 bg-line" />
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            className={`icon-btn h-7 w-7 ${snap ? 'is-active' : ''}`}
            title={`Snapping ${snap ? 'on' : 'off'} (N)`}
            onClick={() => useEditor.getState().setSnap(!snap)}
          >
            <Magnet size={14} />
          </button>
          <button
            type="button"
            className="icon-btn h-7 w-7"
            title="Add / toggle marker at playhead (M)"
            onClick={() => useEditor.getState().addMarker()}
          >
            <Bookmark size={14} />
          </button>
          {selectedLocked && (
            <span className="inline-flex items-center gap-1 rounded-md bg-warn/10 px-1.5 py-0.5 text-[9.5px] text-warn">
              <Lock size={10} /> Locked
            </span>
          )}
        </div>

        <div className="mx-1 min-w-0 flex-1 truncate text-center text-[10.5px] text-faint">
          {hud ? (
            <span className="rounded-md bg-accent/15 px-2 py-0.5 font-mono text-[10px] text-accent">{hud}</span>
          ) : selClips.length ? (
            selectedClipTrack ? `${selClips.length === 1 ? `“${selClips[0].name}”` : `${selClips.length} clips`} on ${selectedClipTrack.name}` : ''
          ) : (
            <span className="hidden lg:inline">Drag clip edges to trim · Ctrl + scroll to zoom · Alt bypasses snapping</span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-0.5" ref={addRef}>
          <div className="relative">
            <button
              type="button"
              className={`btn h-7 gap-1 px-2 text-[10.5px] ${addMenu ? 'border-accent/50 bg-accent/15 text-accent' : ''}`}
              title="Add a new track"
              onClick={() => setAddMenu((v) => !v)}
            >
              <Plus size={12} /> Track <ChevronDown size={10} />
            </button>
            {addMenu && (
              <div className="menu absolute bottom-[34px] right-0 z-[75] w-[152px]" data-tl-menu>
                <div className="px-2 pb-1 pt-1 text-[9px] font-semibold uppercase tracking-widest text-faint">Add track</div>
                {(['video', 'audio', 'text', 'overlay'] as TrackKind[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    className="menu-item py-1.5 text-[11.5px]"
                    onClick={() => {
                      useEditor.getState().addTrack(k);
                      setAddMenu(false);
                    }}
                  >
                    {trackIcon(k)} {TRACK_KIND_LABEL[k]}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="h-4 w-px shrink-0 bg-line" />
          <div className="ml-1 flex items-center gap-1">
            <button type="button" className="icon-btn h-7 w-7" title="Zoom out timeline (Ctrl+-)" onClick={() => useEditor.getState().zoomTimeline(1 / 1.25)}>
              <ZoomOut size={14} />
            </button>
            <input
              type="range"
              className="rng w-[72px]"
              min={4}
              max={600}
              step={1}
              value={pps}
              style={{ ['--pct' as string]: `${((pps - 4) / 596) * 100}%` }}
              title={`${Math.round(pps)} px per second`}
              onChange={(e) => useEditor.getState().setPps(Number(e.target.value))}
            />
            <button type="button" className="icon-btn h-7 w-7" title="Zoom in timeline (Ctrl+=)" onClick={() => useEditor.getState().zoomTimeline(1.25)}>
              <ZoomIn size={14} />
            </button>
            <button type="button" className="btn h-7 px-1.5 text-[10px] tabular-nums" title="Fit timeline to window" onClick={fitTimeline}>
              <Maximize size={11} className="mr-0.5" /> Fit
            </button>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex min-h-0 flex-1">
        {/* Track headers */}
        <div className="flex w-[168px] shrink-0 flex-col border-r border-line bg-panel">
          <div className="flex shrink-0 items-center justify-between border-b border-line bg-bg/40 px-2.5" style={{ height: RULER_H }}>
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">Tracks</span>
            <span className="text-[9px] tabular-nums text-faint">{tracks.length}</span>
          </div>
          <div className="relative min-h-0 flex-1 overflow-hidden">
            <div ref={headersInnerRef} className="will-change-transform">
              {tracks.map((track, i) => (
                <TrackHeader
                  key={track.id}
                  track={track}
                  project={project}
                  selected={selectedTrackId === track.id}
                  highest={i === 0}
                  lowest={i === tracks.length - 1}
                />
              ))}
              {tracks.length === 0 && <div className="p-3 text-center text-[10.5px] text-faint">No tracks. Add one with + Track.</div>}
            </div>
          </div>
        </div>

        {/* Scrollable lanes */}
        <div ref={scrollRef} className="timeline-scroll relative min-w-0 flex-1 overflow-auto overscroll-contain scroll-thin bg-bg/70">
          <div className="relative" style={{ width: contentW, minHeight: '100%' }}>
            {/* Ruler */}
            <div
              ref={rulerRef}
              className="sticky top-0 z-40 cursor-text select-none border-b border-line bg-panel/95 backdrop-blur-sm"
              style={{ height: RULER_H, width: contentW }}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.preventDefault();
                useEditor.getState().setPlaying(false);
                scrubbing.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                scrubFromEvent(e.clientX);
              }}
              onPointerMove={(e) => {
                if (scrubbing.current) scrubFromEvent(e.clientX);
              }}
              onPointerUp={(e) => {
                scrubbing.current = false;
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  /* noop */
                }
              }}
              onPointerCancel={() => {
                scrubbing.current = false;
              }}
            >
              {ticks.map(({ t, major }) => {
                const x = t * pps;
                if (major) {
                  return (
                    <div key={`M${t.toFixed(4)}`} className="pointer-events-none absolute bottom-0 top-0" style={{ left: x }}>
                      <div className="absolute bottom-0 left-0 h-[10px] w-px bg-line2" />
                      <span className="absolute left-1.5 top-[4px] whitespace-nowrap font-mono text-[9.5px] font-medium leading-none tracking-tight text-muted">
                        {rulerLabel(t, step)}
                      </span>
                    </div>
                  );
                }
                return (
                  <div key={`m${t.toFixed(4)}`} className="pointer-events-none absolute bottom-0 h-[5px] w-px bg-line2/60" style={{ left: x }} />
                );
              })}
              {(project.markers ?? []).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  title={`${m.label} (${formatClock(m.time)}) · Click to jump · Right-click to remove`}
                  className="absolute bottom-0 top-0 z-20 -translate-x-1/2 px-1 group"
                  style={{ left: m.time * pps }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (e.button === 0) useEditor.getState().setTime(m.time);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    useEditor.getState().removeMarker(m.id);
                  }}
                >
                  <div
                    className="mx-auto mt-[2px] h-[10px] w-[8px] rounded-t-[2px] shadow-sm transition-transform group-hover:scale-125"
                    style={{
                      backgroundColor: m.color,
                      clipPath: 'polygon(0 0, 100% 0, 100% 65%, 50% 100%, 0 65%)',
                    }}
                  />
                </button>
              ))}
              {/* Playhead handle */}
              <div className="pointer-events-none absolute bottom-0 top-0 z-10" style={{ left: time * pps }}>
                <div className="absolute -left-[5px] top-0 h-[12px] w-[10px] rounded-b-[3px] bg-accent shadow-[0_2px_6px_rgba(124,108,255,0.65)]" style={{ clipPath: 'polygon(0 0, 100% 0, 100% 55%, 50% 100%, 0 55%)' }} />
                <div className="absolute bottom-0 left-0 top-0 w-px bg-accent" />
              </div>
              {duration <= 0 && <span className="pointer-events-none absolute left-3 top-[5px] text-[9.5px] text-faint">Timeline is empty — drag media here</span>}
            </div>

            {/* Lanes */}
            <div ref={lanesRef} className="relative" style={{ minHeight: Math.max(totalHeight, 80) }}>
              {tracks.length === 0 && (
                <div className="flex h-[120px] items-center justify-center text-[11px] text-faint">Add a track from the toolbar to start editing.</div>
              )}
              {tracks.map((track) => {
                const laneClips = clips.filter((c) => c.trackId === track.id);
                const laneCuts = trackCuts(clips, track.id);
                const rgb = TRACK_COLORS[track.kind];
                const dropActive = dragOverTrack === track.id || moveOverTrack === track.id;
                return (
                  <div
                    key={track.id}
                    data-track-id={track.id}
                    className={`lane-bg group/lane relative border-b border-line/80 transition-colors ${
                      selectedTrackId === track.id ? 'bg-elev/25' : track.kind === 'video' ? 'bg-video/[0.025]' : 'bg-transparent'
                    } ${dropActive ? 'bg-accent/10 ring-1 ring-inset ring-accent/60' : ''} ${track.hidden ? 'opacity-55' : ''}`}
                    style={{ height: track.height, width: contentW }}
                    onPointerDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      const st = useEditor.getState();
                      st.selectTrack(track.id);
                      st.select([]);
                    }}
                    onDragOver={(e) => {
                      if (!hasDragPayload(e.dataTransfer)) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'copy';
                      const payload = peekDragPayload();
                      if (!payload || payload.kind === 'transition') {
                        if (dragOverTrack !== null) setDragOverTrack(null);
                        if (dragGhost !== null) setDragGhost(null);
                        if (dragOverClipId !== null) setDragOverClipId(null);
                        return;
                      }
                      if (dragOverTrack !== track.id) setDragOverTrack(track.id);
                      const rect = e.currentTarget.getBoundingClientRect();
                      const rawT = Math.max(0, (e.clientX - rect.left) / pps);
                      if (payload.kind === 'effect') {
                        const hit = laneClips.find((c) => rawT >= c.start && rawT <= c.start + c.duration) || null;
                        if (dragOverClipId !== (hit?.id ?? null)) setDragOverClipId(hit?.id ?? null);
                        if (dragGhost !== null) setDragGhost(null);
                        return;
                      }
                      if (dragOverClipId !== null) setDragOverClipId(null);
                      const st = useEditor.getState();
                      const snapped = snapTime(rawT, [0, st.time, duration], pps, st.snap).time;
                      const durationSec = payloadDuration(payload, project);
                      setDragGhost((cur) =>
                        cur && cur.trackId === track.id && Math.abs(cur.time - snapped) < 1e-4 && cur.duration === durationSec
                          ? cur
                          : { trackId: track.id, time: Math.max(0, snapped), duration: durationSec }
                      );
                    }}
                    onDragLeave={(e) => {
                      if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                      setDragOverTrack((cur) => (cur === track.id ? null : cur));
                      setDragGhost((cur) => (cur?.trackId === track.id ? null : cur));
                      setDragOverClipId(null);
                    }}
                    onDrop={(e) => onLaneDrop(e, track)}
                  >
                    {laneClips.map((clip) => {
                      const selected = selectedSet.has(clip.id);
                      const media = clip.mediaId ? project.media.find((m) => m.id === clip.mediaId) : undefined;
                      const thumb = clip.mediaId ? thumbs[clip.mediaId] : undefined;
                      const wave = clip.mediaId ? waveforms[clip.mediaId] : undefined;
                      const rgb = kindColor(clip.kind, clip);
                      const left = clip.start * pps;
                      const width = Math.max(4, clip.duration * pps);
                      const height = track.height - 8;
                      const missing = !!media?.missing;
                      const hasOverlay = clip.kind === 'text';
                      const showLabel = width > 36;
                      const background: CSSProperties = {};
                      if (thumb && (clip.kind === 'video' || clip.kind === 'image')) {
                        background.backgroundImage = `linear-gradient(90deg, rgba(8,11,20,0.28), rgba(8,11,20,0.55)), url("${fileUrl(thumb).replace(/"/g, '\\"')}")`;
                        background.backgroundSize = clip.kind === 'video' ? 'auto 100%, auto 100%' : 'cover, cover';
                        background.backgroundRepeat = 'repeat-x, no-repeat';
                        background.backgroundPosition = 'left center, center';
                      } else {
                        background.background = `linear-gradient(180deg, rgba(${rgb},0.42), rgba(${rgb},0.24))`;
                      }
                      const fadeInW = Math.min(width / 2, clip.fadeIn * pps);
                      const fadeOutW = Math.min(width / 2, clip.fadeOut * pps);
                      const tInW = clip.transitionIn ? Math.min(width / 2, clip.transitionIn.duration * pps) : 0;
                      const tOutW = clip.transitionOut ? Math.min(width / 2, clip.transitionOut.duration * pps) : 0;
                      return (
                        <div
                          key={clip.id}
                          data-clip-id={clip.id}
                          className={`clip-card group absolute top-[4px] flex select-none items-center overflow-hidden rounded-[6px] border text-white ${
                            selected ? 'clip-selected border-accent' : 'border-black/50 hover:border-white/30'
                          } ${dragOverClipId === clip.id ? 'ring-2 ring-warn ring-offset-1 ring-offset-black/50' : ''} ${
                            track.locked ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
                          }`}
                          style={{
                            left,
                            width,
                            height,
                            backgroundColor: `rgba(${rgb},0.32)`,
                            ...background,
                          }}
                          title={`${clip.name}\n${formatTimecode(clip.start, fps)} → ${formatTimecode(clip.start + clip.duration, fps)} (${clip.duration.toFixed(2)}s)`}
                          onPointerDown={(e) => {
                            const handle = (e.target as HTMLElement).dataset.handle as 'left' | 'right' | undefined;
                            startClipGesture(e, clip, track, handle || 'move');
                          }}
                          onContextMenu={(e) => onClipContext(e, clip)}
                        >
                          {missing && <div className="absolute inset-0 z-[1] bg-[repeating-linear-gradient(135deg,rgba(248,113,113,0.34)_0_8px,rgba(0,0,0,0.28)_8px_16px)]" />}
                          {clip.kind === 'audio' && (
                            <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, rgba(${rgb},0.2), rgba(${rgb},0.08))` }}>
                              <WaveShape samples={wave} clip={clip} media={media} />
                            </div>
                          )}
                          {clip.kind === 'video' && !thumb && <div className="absolute inset-0" style={{ background: `linear-gradient(120deg, rgba(${rgb},0.42), rgba(${rgb},0.14))` }} />}
                          {hasOverlay && (
                            <div className="pointer-events-none absolute inset-0 opacity-50" style={{ background: `repeating-linear-gradient(45deg, rgba(${rgb},0.28) 0 10px, transparent 10px 20px)` }} />
                          )}
                          {/* fade visuals */}
                          {fadeInW > 0.5 && <div className="pointer-events-none absolute inset-y-0 left-0 z-[2]" style={{ width: fadeInW, background: 'linear-gradient(90deg, rgba(0,0,0,0.55), transparent)' }} />}
                          {fadeOutW > 0.5 && <div className="pointer-events-none absolute inset-y-0 right-0 z-[2]" style={{ width: fadeOutW, background: 'linear-gradient(270deg, rgba(0,0,0,0.55), transparent)' }} />}
                          {/* transition markers */}
                          {tInW > 0.5 && (
                            <div className="pointer-events-none absolute inset-y-0 left-0 z-[3] flex items-center justify-start overflow-hidden bg-gradient-to-r from-white/35 to-transparent pl-0.5" style={{ width: Math.max(6, tInW) }}>
                              <span className="text-[7px] font-black leading-none text-white/90 drop-shadow">▸</span>
                            </div>
                          )}
                          {tOutW > 0.5 && (
                            <div className="pointer-events-none absolute inset-y-0 right-0 z-[3] flex items-center justify-end overflow-hidden bg-gradient-to-l from-white/35 to-transparent pr-0.5" style={{ width: Math.max(6, tOutW) }}>
                              <span className="text-[7px] font-black leading-none text-white/90 drop-shadow">◂</span>
                            </div>
                          )}
                          {clip.keyframes && (
                            <div className="pointer-events-none absolute bottom-[2px] left-0 right-0 z-[5] h-[8px]">
                              {Array.from(
                                new Set(
                                  Object.values(clip.keyframes)
                                    .flatMap((arr) => arr ?? [])
                                    .map((k) => k.time.toFixed(2))
                                )
                              ).map((tStr) => (
                                <span
                                  key={tStr}
                                  className="absolute bottom-0 -translate-x-1/2 text-[8px] leading-none text-warn drop-shadow"
                                  style={{ left: Number(tStr) * pps }}
                                >
                                  ◆
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="pointer-events-none relative z-[4] flex min-w-0 flex-1 items-center gap-1 px-1.5" style={{ paddingLeft: Math.min(18, Math.max(4, tInW * 0.5)) }}>
                            <span className="flex h-[17px] w-[17px] shrink-0 items-center justify-center rounded-[4px] bg-black/35 text-white/90 ring-1 ring-white/10">
                              <ClipIcon clip={clip} size={10} />
                            </span>
                            {showLabel && (
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[10.5px] font-semibold leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">{clip.name}</span>
                                {height >= 44 && width > 92 && (
                                  <span className="mt-[3px] flex items-center gap-1.5 truncate font-mono text-[8.5px] leading-none text-white/65">
                                    <span>{clip.duration.toFixed(2)}s</span>
                                    {Math.abs((clip.speed || 1) - 1) > 0.001 && <span className="rounded bg-black/35 px-1 text-[8px] text-white/85">{clip.speed}x</span>}
                                    {clip.muted && (clip.kind === 'audio' || track.kind === 'audio' || track.kind === 'video') && <VolumeX size={8} />}
                                    {clip.effects.some((e) => e.enabled) && <Sparkles size={8} />}
                                  </span>
                                )}
                              </span>
                            )}
                            {missing && width > 90 && (
                              <span className="ml-auto flex shrink-0 items-center gap-0.5 rounded bg-danger/85 px-1 py-[1px] text-[8px] font-bold uppercase text-white">
                                <Unlink size={8} /> Missing
                              </span>
                            )}
                            {clip.muted && clip.kind === 'audio' && width > 54 && !missing && (
                              <span className="ml-auto shrink-0 rounded bg-black/40 p-0.5 text-white/75"><VolumeX size={9} /></span>
                            )}
                          </div>
                          {width > 60 && !missing && (clip.opacity < 0.999 || clip.kind === 'audio') && (
                            <span className="pointer-events-none absolute right-1.5 top-1 z-[4] rounded bg-black/40 px-1 font-mono text-[8px] leading-[12px] text-white/75">
                              {clip.kind === 'audio' ? `${Math.round(clip.volume * 100)}%` : `${Math.round(clip.opacity * 100)}%`}
                            </span>
                          )}

                          {/* Trim handles */}
                          {!track.locked && (
                            <>
                              <div
                                data-handle="left"
                                className={`absolute bottom-0 left-0 top-0 z-[6] w-[7px] cursor-ew-resize ${selected ? 'bg-accent/80' : 'bg-white/40 opacity-0 group-hover:opacity-100'}`}
                                title="Drag to trim start"
                              />
                              <div
                                data-handle="right"
                                className={`absolute bottom-0 right-0 top-0 z-[6] w-[7px] cursor-ew-resize ${selected ? 'bg-accent/80' : 'bg-white/40 opacity-0 group-hover:opacity-100'}`}
                                title="Drag to trim end"
                              />
                              {selected && (
                                <>
                                  <div data-handle="left" className="pointer-events-none absolute left-[1.5px] top-1/2 z-[7] h-3 w-[2px] -translate-y-1/2 rounded-full bg-white/90" />
                                  <div data-handle="right" className="pointer-events-none absolute right-[1.5px] top-1/2 z-[7] h-3 w-[2px] -translate-y-1/2 rounded-full bg-white/90" />
                                </>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })}

                    {/* Junction transition markers */}
                    {laneCuts.map((cut) => {
                      const key = `${cut.left.id}:${cut.right.id}`;
                      const tr = cut.active && cut.right.transitionIn ? TRANSITION_MAP[cut.right.transitionIn.type] : null;
                      const dragOver = junctionDrag === key;
                      return (
                        <button
                          key={`cut-${key}`}
                          type="button"
                          data-junction={key}
                          className={`absolute top-1/2 z-30 flex h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border transition-all ${
                            cut.active
                              ? 'border-accent bg-accent text-white shadow-[0_0_0_2px_rgba(124,108,255,0.25)]'
                              : 'border-line2 bg-panel/95 text-muted opacity-0 hover:border-accent hover:text-accent group-hover/lane:opacity-100 focus-visible:opacity-100'
                          } ${dragOver ? 'scale-125 border-accent bg-accent/30 text-white opacity-100 ring-2 ring-accent/60' : ''}`}
                          style={{ left: cut.center * pps }}
                          title={
                            cut.active && tr
                              ? `${tr.name} between “${cut.left.name}” and “${cut.right.name}” (${cut.right.transitionIn!.duration.toFixed(2)}s) · Click to remove · Drop a transition to replace`
                              : `Click to add a transition between “${cut.left.name}” and “${cut.right.name}” · Or drop a transition here`
                          }
                          onPointerDown={(e) => e.stopPropagation()}
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            const st = useEditor.getState();
                            st.applyTransitionAtCut(cut.left.id, cut.right.id, cut.active ? null : 'crossDissolve');
                          }}
                          onDragOver={(e) => {
                            if (!hasDragPayload(e.dataTransfer)) return;
                            const payload = peekDragPayload();
                            if (!payload || payload.kind !== 'transition') return;
                            e.preventDefault();
                            e.stopPropagation();
                            e.dataTransfer.dropEffect = 'copy';
                            setDragOverTrack(null);
                            setDragGhost(null);
                            setDragOverClipId(null);
                            if (junctionDrag !== key) setJunctionDrag(key);
                          }}
                          onDragLeave={(e) => {
                            e.stopPropagation();
                            if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                            setJunctionDrag((cur) => (cur === key ? null : cur));
                          }}
                          onDrop={(e) => {
                            if (!hasDragPayload(e.dataTransfer)) return;
                            const payload = readDragPayload(e.dataTransfer);
                            if (!payload || payload.kind !== 'transition') return;
                            e.preventDefault();
                            e.stopPropagation();
                            endDrag();
                            setJunctionDrag(null);
                            setDragOverTrack(null);
                            setDragGhost(null);
                            setDragOverClipId(null);
                            useEditor.getState().applyTransitionAtCut(cut.left.id, cut.right.id, payload.transition, payload.duration);
                          }}
                        >
                          <Layers size={10} />
                        </button>
                      );
                    })}

                    {/* Drop ghost */}
                    {dragGhost && dragGhost.trackId === track.id && (
                      <div className="pointer-events-none absolute bottom-0 top-0 z-[18]" style={{ left: dragGhost.time * pps }}>
                        <div className="absolute inset-y-[2px] left-0 w-[2px] -translate-x-1/2 rounded-full bg-accent shadow-[0_0_8px_rgba(124,108,255,0.85)]" />
                        <div
                          className="absolute top-[5px] rounded-[6px] border border-accent/80 bg-accent/15"
                          style={{ left: 1, width: Math.max(8, dragGhost.duration * pps), height: Math.max(12, track.height - 10) }}
                        />
                      </div>
                    )}

                    {/* Playhead over lanes */}
                    <div className="pointer-events-none absolute bottom-0 top-0 z-20 w-px bg-accent/85" style={{ left: time * pps }} />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Clip context menu */}
      {menu && menuClip && (
        <div className="menu fixed z-[100] w-[214px]" style={{ left: menu.x, top: menu.y }} data-tl-menu>
          <div className="truncate px-2 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-faint">{menuClip.name}</div>
          <button
            type="button"
            className="menu-item"
            disabled={time <= menuClip.start + 0.001 || time >= menuClip.start + menuClip.duration - 0.001}
            onClick={() => { setMenu(null); useEditor.getState().splitAtPlayhead(); }}
          >
            <Scissors size={13} /> Split at playhead
          </button>
          <button type="button" className="menu-item" onClick={() => { setMenu(null); useEditor.getState().duplicateSelection(); }}>
            <CopyPlus size={13} /> Duplicate <span className="kbd">Ctrl+D</span>
          </button>
          <button type="button" className="menu-item" onClick={() => { setMenu(null); useEditor.getState().copySelection(); }}>
            <Copy size={13} /> Copy <span className="kbd">Ctrl+C</span>
          </button>
          <button type="button" className="menu-item" disabled={!clipboard} onClick={() => { setMenu(null); useEditor.getState().pasteAtPlayhead(); }}>
            <Layers size={13} /> Paste at playhead <span className="kbd">Ctrl+V</span>
          </button>
          {menuClip.kind === 'video' && (
            <>
              <div className="my-1 h-px bg-line" />
              <button type="button" className="menu-item" disabled={!menuMedia?.hasAudio || exporting} onClick={() => { setMenu(null); useEditor.getState().detachAudio(menuClip.id); }}>
                <AudioLines size={13} /> Detach audio <span className="kbd">Alt+D</span>
              </button>
              <button type="button" className="menu-item" disabled={!menuMedia || exporting} onClick={() => { const id = menuClip.id; setMenu(null); void useEditor.getState().reverseClip(id); }}>
                <Undo2 size={13} /> Reverse clip
              </button>
              <button type="button" className="menu-item" disabled={!menuMedia || exporting} onClick={() => { const id = menuClip.id; setMenu(null); void useEditor.getState().freezeFrameClip(id); }}>
                <Pause size={13} /> Freeze frame
              </button>
              {menuMedia?.missing && (
                <button type="button" className="menu-item" onClick={() => { const mid = menuMedia.id; setMenu(null); void useEditor.getState().relinkMedia(mid); }}>
                  <Link2 size={13} /> Relink media…
                </button>
              )}
            </>
          )}
          <div className="my-1 h-px bg-line" />
          <button type="button" className="menu-item text-warn" onClick={() => { setMenu(null); useEditor.getState().deleteSelection(false); }}>
            <Trash2 size={13} /> Delete <span className="kbd">Del</span>
          </button>
          <button type="button" className="menu-item text-danger" onClick={() => { setMenu(null); useEditor.getState().deleteSelection(true); }}>
            <Trash2 size={13} /> Ripple delete <span className="kbd">Shift+Del</span>
          </button>
        </div>
      )}
    </section>
  );
}
