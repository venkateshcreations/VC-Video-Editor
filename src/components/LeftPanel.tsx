import { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  CircleDot,
  Clock,
  Download,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Link2,
  Music,
  Plus,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Sticker,
  Trash2,
  Type,
  Upload,
  Wand2,
  Zap,
} from 'lucide-react';
import type { Clip, EffectType, MediaItem, Project, TransitionType } from '../types';
import {
  COLOR_SLIDERS,
  EFFECT_DEFS,
  SHAPE_DEFS,
  SHAPE_PALETTE,
  STICKER_BADGES,
  STICKER_EMOJIS,
  TEXT_FONT_FAMILIES,
  TEXT_PRESETS,
  TRANSITION_DEFS,
  makeBadgeSticker,
  makeEmojiSticker,
  makeShapeData,
} from '../constants';
import { startDrag, endDrag } from '../lib/dnd';
import { fileUrl } from '../lib/tauri';
import { formatSrt, parseSrt } from '../lib/srt';
import { clamp, formatClock, formatBytes } from '../lib/utils';
import { useEditor, type LeftTab } from '../store/useEditor';
import { ColorField, Slider } from './inputs';

export const LEFT_TABS: { id: LeftTab; label: string; icon: typeof Film; group: string }[] = [
  { id: 'media', label: 'Media', icon: Film, group: 'Library' },
  { id: 'audio', label: 'Audio', icon: Music, group: 'Library' },
  { id: 'text', label: 'Text', icon: Type, group: 'Create' },
  { id: 'stickers', label: 'Stickers', icon: Sticker, group: 'Create' },
  { id: 'assets', label: 'Shapes', icon: Shapes, group: 'Create' },
  { id: 'transitions', label: 'Transitions', icon: Layers, group: 'Enhance' },
  { id: 'effects', label: 'Effects', icon: Sparkles, group: 'Enhance' },
  { id: 'filters', label: 'Color', icon: SlidersHorizontal, group: 'Enhance' },
];

const PANEL_TITLES: Record<LeftTab, { title: string; sub: string }> = {
  media: { title: 'Media Library', sub: 'Videos, images and audio on this device' },
  audio: { title: 'Audio', sub: 'Music, voice and sound effects' },
  text: { title: 'Text & Titles', sub: 'Drop a title onto the text track' },
  transitions: { title: 'Transitions', sub: 'Blend clips into one another' },
  effects: { title: 'Effects', sub: 'Stack visual looks on a clip' },
  filters: { title: 'Color & Filters', sub: 'Fine-tune the look of your clip' },
  stickers: { title: 'Stickers', sub: 'Emoji and badge overlays' },
  assets: { title: 'Shapes', sub: 'Add graphic elements to your video' },
};

function Waveform({ samples, className = '' }: { samples?: number[]; className?: string }) {
  if (!samples || !samples.length) {
    return (
      <div className={`flex items-end gap-[2px] ${className}`}>
        {Array.from({ length: 32 }, (_, i) => (
          <span key={i} className="flex-1 rounded-sm bg-audio/40" style={{ height: `${20 + ((i * 31) % 55)}%` }} />
        ))}
      </div>
    );
  }
  const step = Math.max(1, Math.floor(samples.length / 64));
  const bars: number[] = [];
  for (let i = 0; i < samples.length; i += step) {
    let max = 0;
    for (let j = i; j < Math.min(samples.length, i + step); j++) max = Math.max(max, samples[j] || 0);
    bars.push(max);
  }
  return (
    <div className={`flex items-end gap-[1px] ${className}`}>
      {bars.map((v, i) => (
        <span key={i} className="flex-1 rounded-sm bg-audio/70" style={{ height: `${Math.max(8, clamp(v, 0, 1) * 100)}%` }} />
      ))}
    </div>
  );
}

function MediaCard({ media, audioOnly }: { media: MediaItem; audioOnly?: boolean }) {
  const selected = useEditor((s) => s.selectedMediaId === media.id);
  const thumb = useEditor((s) => s.thumbs[media.id]);
  const wave = useEditor((s) => s.waveforms[media.id]);
  const selectMedia = useEditor((s) => s.selectMedia);
  const addToTimeline = useEditor((s) => s.addMediaToTimeline);
  const removeMedia = useEditor((s) => s.removeMedia);
  const relinkMedia = useEditor((s) => s.relinkMedia);
  const createProxy = useEditor((s) => s.createProxy);

  return (
    <div
      className={`group relative rounded-xl border transition ${
        media.missing ? 'opacity-80' : 'cursor-grab active:cursor-grabbing'
      } ${selected ? 'border-accent/50 bg-accent/10' : 'border-line bg-elev/40 hover:border-line2 hover:bg-hover'}`}
      draggable={!media.missing}
      onDragStart={(e) => {
        if (media.missing) {
          e.preventDefault();
          return;
        }
        startDrag(e, { kind: 'media', mediaId: media.id });
      }}
      onDragEnd={endDrag}
      onClick={() => selectMedia(media.id)}
      onDoubleClick={() => addToTimeline(media.id)}
      title="Double-click to add at the playhead, or drag onto a track"
    >
      <div className="flex items-center gap-2.5 p-2">
      <div className="relative h-12 w-[68px] shrink-0 overflow-hidden rounded-lg border border-line bg-bg">
        {media.kind === 'image' && (thumb || media.path) ? (
          <img src={thumb ? fileUrl(thumb) : fileUrl(media.path)} alt="" className="h-full w-full object-cover" loading="lazy" />
        ) : media.kind === 'video' && thumb ? (
          <img src={fileUrl(thumb)} alt="" className="h-full w-full object-cover" loading="lazy" />
        ) : media.kind === 'audio' || audioOnly ? (
          <div className="flex h-full w-full items-center justify-center px-1.5">
            <Waveform samples={wave} className="h-7 w-full" />
          </div>
        ) : (
          <div className="flex h-full w-full items-center justify-center text-faint">
            {media.kind === 'video' ? <Film size={18} /> : media.kind === 'image' ? <ImageIcon size={18} /> : <Music size={18} />}
          </div>
        )}
        <span className="absolute bottom-0.5 right-0.5 rounded bg-black/70 px-1 text-[8.5px] font-medium text-white">
          {formatClock(media.duration || 0)}
        </span>
        {media.missing && (
          <span className="absolute inset-0 flex items-center justify-center bg-danger/75 text-[9px] font-bold uppercase tracking-wide text-white">
            Missing
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[11.5px] font-semibold leading-tight">{media.name}</div>
        <div className="mt-0.5 flex items-center gap-1.5 text-[9.5px] text-faint">
          <span className="uppercase">{media.kind}</span>
          {media.width > 0 && <span>{media.width}×{media.height}</span>}
          {media.fileSize > 0 && <span>{formatBytes(media.fileSize)}</span>}
        </div>
        {media.proxyPath && <div className="mt-0.5 text-[9px] font-medium text-ok">Preview proxy ready</div>}
      </div>
      <div className="flex shrink-0 flex-col gap-0.5 opacity-0 transition group-hover:opacity-100">
        <button
          type="button"
          className="icon-btn h-6 w-6"
          title="Add to timeline at playhead"
          disabled={media.missing}
          onClick={(e) => {
            e.stopPropagation();
            addToTimeline(media.id);
          }}
        >
          <Plus size={13} />
        </button>
        {media.missing ? (
          <button
            type="button"
            className="icon-btn h-6 w-6"
            title="Relink file"
            onClick={(e) => {
              e.stopPropagation();
              void relinkMedia(media.id);
            }}
          >
            <Link2 size={12} />
          </button>
        ) : (
          <button
            type="button"
            className="icon-btn is-danger h-6 w-6"
            title="Remove from project"
            onClick={(e) => {
              e.stopPropagation();
              removeMedia(media.id, true);
            }}
          >
            <Trash2 size={12} />
          </button>
        )}
      </div>
      </div>
      {selected && !media.missing && (
        <div className="flex w-full items-center gap-1 border-t border-line px-2 py-1.5" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="btn h-6 flex-1 px-1.5 text-[10px]" onClick={() => addToTimeline(media.id)}>
            <Plus size={11} /> Add to timeline
          </button>
          {media.kind === 'video' && !media.proxyPath && (
            <button type="button" className="btn h-6 px-1.5 text-[10px]" title="Build a lighter preview proxy" onClick={() => void createProxy(media.id)}>
              <Zap size={11} /> Proxy
            </button>
          )}
          {media.kind === 'video' && media.proxyPath && <span className="chip px-1.5 text-[9px]">Proxy</span>}
        </div>
      )}
    </div>
  );
}

function MediaPanel({ audioOnly }: { audioOnly?: boolean }) {
  const media = useEditor((s) => s.project?.media || []);
  const thumbs = useEditor((s) => s.thumbs);
  const importing = useEditor((s) => s.importingCount);
  const importMedia = useEditor((s) => s.importMedia);
  const items = audioOnly ? media.filter((m) => m.kind === 'audio' || m.hasAudio) : media;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-line p-2.5">
        <button type="button" className="btn btn-primary w-full" onClick={() => void importMedia()} disabled={importing > 0}>
          <Upload size={13} />
          {importing > 0 ? `Importing ${importing}…` : audioOnly ? 'Import Audio' : 'Import Media'}
        </button>
        <div className="mt-2 flex items-center justify-between px-0.5 text-[10px] text-faint">
          <span>{items.length} {audioOnly ? 'audio files' : 'items'}</span>
          <span>Double-click to add</span>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto scroll-thin p-2">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line px-4 py-10 text-center">
            {audioOnly ? <Music size={22} className="text-faint" /> : <FolderOpen size={22} className="text-faint" />}
            <div className="text-[12px] font-medium">{audioOnly ? 'No audio yet' : 'Your library is empty'}</div>
            <div className="text-[10.5px] leading-relaxed text-faint">
              {audioOnly ? 'Import MP3, WAV, M4A and more to add music or narration to your timeline.' : 'Import video, image and audio files from your computer. Nothing is uploaded anywhere.'}
            </div>
            <button type="button" className="btn btn-soft mt-1 h-7 text-[11px]" onClick={() => void importMedia()}>
              <Plus size={12} /> Choose files
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {items.map((m) => (
              <MediaCard key={m.id} media={m} audioOnly={audioOnly} />
            ))}
          </div>
        )}
        {!audioOnly && Object.values(thumbs).length > 0 && <div className="h-1" />}
      </div>
    </div>
  );
}

function TextPanel() {
  const addTextPreset = useEditor((s) => s.addTextPreset);
  const addCustomText = useEditor((s) => s.addCustomText);
  const importSubtitles = useEditor((s) => s.importSubtitles);
  const project = useEditor((s) => s.project);
  const toast = useEditor((s) => s.toast);
  const srtInputRef = useRef<HTMLInputElement>(null);

  const handleExportSrt = () => {
    if (!project) return;
    const textClips = project.clips.filter((c) => c.kind === 'text' && c.textData?.text);
    if (textClips.length === 0) {
      toast('info', 'No text or subtitle clips to export');
      return;
    }
    const srt = formatSrt(
      textClips.map((c) => ({
        start: c.start,
        end: c.start + c.duration,
        text: c.textData?.text ?? '',
      }))
    );
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name || 'subtitles'}.srt`;
    a.click();
    URL.revokeObjectURL(url);
    toast('success', 'Exported SRT subtitles');
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-line p-2.5 space-y-2">
        <button type="button" className="btn btn-primary w-full" onClick={() => addCustomText()}>
          <Plus size={13} /> Add Custom Text
        </button>
        <div className="grid grid-cols-2 gap-1.5">
          <input
            ref={srtInputRef}
            type="file"
            accept=".srt,.vtt"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              const raw = await file.text();
              const cues = parseSrt(raw);
              if (cues.length === 0) {
                toast('warning', 'No valid cues found in file');
                return;
              }
              importSubtitles(cues);
            }}
          />
          <button
            type="button"
            className="btn btn-soft h-7 text-[11px]"
            onClick={() => srtInputRef.current?.click()}
          >
            <Upload size={11} /> Import SRT
          </button>
          <button
            type="button"
            className="btn btn-soft h-7 text-[11px]"
            onClick={handleExportSrt}
          >
            <Download size={11} /> Export SRT
          </button>
        </div>
        <p className="text-[10px] leading-relaxed text-faint">Click a title style to place it at the playhead, or import/export .srt subtitles.</p>
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto scroll-thin p-2">
        {TEXT_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            draggable
            onDragStart={(e) => startDrag(e, { kind: 'textPreset', presetId: preset.id })}
            onDragEnd={endDrag}
            onClick={() => addTextPreset(preset.id)}
            title="Click to add at the playhead, or drag onto the timeline"
            className="group block w-full cursor-grab overflow-hidden rounded-xl border border-line bg-elev/40 text-left transition hover:border-accent/50 hover:bg-hover active:cursor-grabbing"
          >
            <div
              className="relative flex h-[78px] items-center justify-center overflow-hidden px-4 text-center"
              style={{ background: 'radial-gradient(ellipse at 50% 40%, #1d2438, #0a0d16 75%)' }}
            >
              <span
                style={{
                  fontFamily: preset.preview.fontFamily,
                  fontWeight: preset.preview.fontWeight,
                  fontSize: preset.preview.fontSize,
                  letterSpacing: preset.preview.letterSpacing,
                  textTransform: preset.preview.textTransform,
                  fontStyle: preset.preview.fontStyle,
                  color: preset.preview.color,
                  background: preset.preview.background,
                  padding: preset.preview.padding,
                  borderRadius: preset.preview.borderRadius,
                  borderLeft: preset.preview.borderLeft,
                  textShadow: preset.preview.textShadow,
                  lineHeight: preset.preview.lineHeight,
                  textAlign: preset.preview.textAlign,
                  maxWidth: '100%',
                }}
              >
                {preset.sample}
              </span>
              <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-md bg-accent text-white opacity-0 transition group-hover:opacity-100">
                <Plus size={12} />
              </span>
            </div>
            <div className="px-2.5 py-2">
              <div className="text-[11.5px] font-semibold">{preset.name}</div>
              <div className="mt-0.5 text-[10px] text-faint">{preset.blurb}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function adjacentCutPair(project: Project, clip: Clip, position: 'before' | 'after'): { left: Clip; right: Clip } | null {
  const ordered = project.clips
    .filter((c) => c.trackId === clip.trackId)
    .sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
  const idx = ordered.findIndex((c) => c.id === clip.id);
  if (idx < 0) return null;
  const left = position === 'before' ? ordered[idx - 1] : clip;
  const right = position === 'before' ? clip : ordered[idx + 1];
  if (!left || !right) return null;
  if (!isVisualClip(left) || !isVisualClip(right)) return null;
  const gap = right.start - (left.start + left.duration);
  if (gap > 0.0015 || gap < -(Math.min(left.duration, right.duration) + 0.0015)) return null;
  return { left, right };
}

function isVisualClip(clip: Clip): boolean {
  return clip.kind === 'video' || clip.kind === 'image' || clip.kind === 'text';
}

function TransitionPanel() {
  const clip = useEditor((s) => (s.project && s.selection.length ? s.project.clips.find((c) => c.id === s.selection[s.selection.length - 1]) || null : null));
  const project = useEditor((s) => s.project);
  const updateClip = useEditor((s) => s.updateClip);
  const applyTransitionAtCut = useEditor((s) => s.applyTransitionAtCut);
  const applyTransitionToAllCuts = useEditor((s) => s.applyTransitionToAllCuts);
  const [mode, setMode] = useState<'cut' | 'edges'>('cut');
  const [side, setSide] = useState<'before' | 'after'>('after');
  const [pick, setPick] = useState<TransitionType>('crossDissolve');

  const beforePair = project && clip ? adjacentCutPair(project, clip, 'before') : null;
  const afterPair = project && clip ? adjacentCutPair(project, clip, 'after') : null;
  const hasBefore = !!beforePair;
  const hasAfter = !!afterPair;
  const pair = side === 'before' ? beforePair : afterPair;
  const activeInst = pair?.right.transitionIn ?? null;
  const activeType = activeInst?.type ?? null;

  useEffect(() => {
    if (activeType) setPick(activeType);
  }, [activeType]);

  useEffect(() => {
    if (side === 'before' && !hasBefore && hasAfter) setSide('after');
    else if (side === 'after' && !hasAfter && hasBefore) setSide('before');
  }, [side, hasBefore, hasAfter]);

  const applyEdge = (edgeSide: 'in' | 'out', type: TransitionType) => {
    if (!clip) return;
    const key = edgeSide === 'in' ? 'transitionIn' : 'transitionOut';
    const existing = clip[key];
    if (existing?.type === type) {
      updateClip(clip.id, { [key]: null }, 'Remove transition');
    } else {
      const def = TRANSITION_DEFS.find((d) => d.type === type)!;
      updateClip(clip.id, { [key]: { type, duration: Math.min(def.defaultDuration, clip.duration) } }, 'Apply transition');
    }
  };

  const chooseTransition = (type: TransitionType) => {
    setPick(type);
    if (!pair) return;
    if (activeType === type) applyTransitionAtCut(pair.left.id, pair.right.id, null);
    else applyTransitionAtCut(pair.left.id, pair.right.id, type);
  };

  const pickDef = TRANSITION_DEFS.find((d) => d.type === pick) ?? TRANSITION_DEFS[0];
  const sides: { side: 'in' | 'out'; title: string; sub: string }[] = [
    { side: 'in', title: 'Entrance', sub: 'Plays as the clip begins' },
    { side: 'out', title: 'Exit', sub: 'Plays as the clip ends' },
  ];

  return (
    <div className="min-h-0 flex-1 overflow-y-auto scroll-thin p-2.5">
      <div className="mb-3 rounded-xl border border-line bg-elev/50 p-2.5">
        <div className="flex items-center gap-1.5">
          <Layers size={12} className="shrink-0 text-accent" />
          <div className="truncate text-[11.5px] font-semibold">{clip ? clip.name : 'Transition library'}</div>
        </div>
        <div className="mt-0.5 text-[10px] leading-relaxed text-faint">
          {clip
            ? 'Transitions live at the cut between two touching clips on the same track. Click a cut marker on the timeline or drop a transition onto it.'
            : 'Drag any transition onto a cut marker on the timeline, or select a clip to target its cut. Nothing needs to be selected to browse the library.'}
        </div>
      </div>

      {clip && (
        <div className="mb-3 grid grid-cols-2 gap-1 rounded-lg border border-line bg-elev/40 p-0.5">
          <button
            type="button"
            onClick={() => setMode('cut')}
            className={`rounded-md px-2 py-1 text-[10.5px] font-medium transition ${mode === 'cut' ? 'bg-accent text-white shadow' : 'text-muted hover:text-ink'}`}
          >
            Between clips
          </button>
          <button
            type="button"
            onClick={() => setMode('edges')}
            className={`rounded-md px-2 py-1 text-[10.5px] font-medium transition ${mode === 'edges' ? 'bg-accent text-white shadow' : 'text-muted hover:text-ink'}`}
          >
            Clip edges
          </button>
        </div>
      )}

      {clip && mode === 'edges' ? (
        sides.map(({ side: edgeSide, title, sub }) => {
          const current = clip[edgeSide === 'in' ? 'transitionIn' : 'transitionOut'];
          return (
            <div key={edgeSide} className="mb-4">
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">{title}</span>
                <span className="text-[9.5px] text-faint">{sub}</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {TRANSITION_DEFS.map((def) => {
                  const Icon = def.icon;
                  const active = current?.type === def.type;
                  return (
                    <button
                      key={def.type}
                      type="button"
                      draggable
                      onDragStart={(e) => startDrag(e, { kind: 'transition', transition: def.type })}
                      onDragEnd={endDrag}
                      onClick={() => applyEdge(edgeSide, def.type)}
                      className={`flex cursor-grab items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left transition active:cursor-grabbing ${
                        active ? 'border-accent/60 bg-accent/15 text-ink' : 'border-line bg-elev/40 text-muted hover:bg-hover hover:text-ink'
                      }`}
                      title={`${def.blurb} · Click to toggle on the clip ${edgeSide === 'in' ? 'entrance' : 'exit'} · Drag onto a timeline cut`}
                    >
                      <Icon size={13} className={active ? 'text-accent' : ''} />
                      <span className="truncate text-[10.5px] font-medium">{def.name}</span>
                    </button>
                  );
                })}
              </div>
              {current && (
                <div className="mt-2 flex items-center gap-2 rounded-lg border border-line bg-elev/40 px-2.5 py-2">
                  <span className="w-[70px] shrink-0 text-[10.5px] text-muted">Duration</span>
                  <div className="flex-1">
                    <Slider
                      min={0.1}
                      max={Math.max(0.1, Math.min(clip.duration, 3))}
                      step={0.05}
                      value={current.duration}
                      unit="s"
                      onChange={(v) =>
                        updateClip(clip.id, { [edgeSide === 'in' ? 'transitionIn' : 'transitionOut']: { ...current, duration: v } }, 'Adjust transition')
                      }
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })
      ) : (
        <>
          {clip && (
            <div className="mb-2.5 grid grid-cols-2 gap-1.5">
              {(['before', 'after'] as const).map((pos) => {
                const p = pos === 'before' ? beforePair : afterPair;
                const selectedSide = side === pos;
                return (
                  <button
                    key={pos}
                    type="button"
                    disabled={!p}
                    onClick={() => setSide(pos)}
                    className={`rounded-lg border px-2 py-1.5 text-left transition ${
                      selectedSide && p ? 'border-accent/60 bg-accent/15' : 'border-line bg-elev/40'
                    } ${p ? 'hover:border-accent/40 hover:bg-hover' : 'cursor-not-allowed opacity-45'}`}
                    title={p ? `${p.left.name} → ${p.right.name}` : 'No touching clip on this side'}
                  >
                    <span className="block text-[8.5px] font-semibold uppercase tracking-[0.12em] text-faint">{pos === 'before' ? 'Before' : 'After'}</span>
                    <span className="mt-0.5 block truncate text-[10.5px] font-medium">
                      {p ? `${p.left.name} → ${p.right.name}` : 'No touching clip'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {clip && !pair && (
            <div className="mb-3 rounded-lg border border-dashed border-line px-3 py-3 text-[10.5px] leading-relaxed text-faint">
              The selected clip does not touch a neighbour yet. Close the gap or overlap a clip on its track to create a cut, then pick a transition here.
            </div>
          )}

          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <span className="shrink-0 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">{pair ? 'At this cut' : 'Transition library'}</span>
            {pair && <span className="truncate text-[9.5px] text-faint">{pair.left.name} → {pair.right.name}</span>}
          </div>
          <div className="mb-2 grid grid-cols-2 gap-1.5">
            {TRANSITION_DEFS.map((def) => {
              const Icon = def.icon;
              const active = activeType === def.type;
              return (
                <button
                  key={def.type}
                  type="button"
                  draggable
                  onDragStart={(e) => startDrag(e, { kind: 'transition', transition: def.type })}
                  onDragEnd={endDrag}
                  onClick={() => chooseTransition(def.type)}
                  className={`flex cursor-grab items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left transition active:cursor-grabbing ${
                    active ? 'border-accent/60 bg-accent/15 text-ink' : 'border-line bg-elev/40 text-muted hover:bg-hover hover:text-ink'
                  }`}
                  title={
                    pair
                      ? `${def.blurb} · Click to apply${active ? ' / remove' : ''} · Drag onto a timeline cut`
                      : `${def.blurb} · Click to pick for Apply to all cuts · Drag onto a timeline cut`
                  }
                >
                  <Icon size={13} className={active ? 'text-accent' : ''} />
                  <span className="truncate text-[10.5px] font-medium">{def.name}</span>
                </button>
              );
            })}
          </div>
          {activeInst && pair && (
            <div className="mb-3 flex items-center gap-2 rounded-lg border border-line bg-elev/40 px-2.5 py-2">
              <span className="w-[70px] shrink-0 text-[10.5px] text-muted">Duration</span>
              <div className="flex-1">
                <Slider
                  min={0.05}
                  max={Math.max(0.05, Math.min(10, pair.left.duration, pair.right.duration))}
                  step={0.05}
                  value={activeInst.duration}
                  unit="s"
                  onChange={(v) => applyTransitionAtCut(pair.left.id, pair.right.id, activeInst.type, v)}
                />
              </div>
            </div>
          )}
          {!pair && (
            <p className="mb-2 text-[9.5px] leading-relaxed text-faint">
              {clip
                ? 'Click a transition to pick it for “Apply to all cuts”. Drag it onto a cut marker, or close the gap to this clip’s neighbour first.'
                : 'Click a transition to pick it for “Apply to all cuts”, or drag it straight onto a cut marker on the timeline.'}
            </p>
          )}

          <button
            type="button"
            className="btn btn-soft h-8 w-full text-[10.5px]"
            onClick={() => applyTransitionToAllCuts(pick)}
            title={`Apply ${pickDef.name} to every cut between touching clips`}
          >
            <Layers size={12} /> Apply {pickDef.name} to all cuts
          </button>
          <p className="mt-2 text-[9.5px] leading-relaxed text-faint">
            Tip: drag any transition from the grid straight onto a cut marker on the timeline. Click an active transition to remove it.
          </p>
        </>
      )}
    </div>
  );
}

function EffectsPanel() {
  const clip = useEditor((s) => (s.project && s.selection.length ? s.project.clips.find((c) => c.id === s.selection[s.selection.length - 1]) || null : null));
  const updateClip = useEditor((s) => s.updateClip);
  const applyEffectToClip = useEditor((s) => s.applyEffectToClip);

  if (!clip) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 px-8 text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-elev text-faint"><Sparkles size={18} /></div>
        <div className="text-[12px] font-medium">Select a clip</div>
        <div className="text-[10.5px] leading-relaxed text-faint">Pick a visual clip to stack blur, grain, glow and more.</div>
      </div>
    );
  }

  const addEffect = (type: EffectType) => {
    applyEffectToClip(clip.id, type);
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto scroll-thin p-2.5">
      <div className="panel-title mb-1.5">Applied to {clip.name}</div>
      {clip.effects.length === 0 ? (
        <div className="mb-3 rounded-lg border border-dashed border-line px-3 py-3 text-center text-[10.5px] text-faint">
          No effects yet. Add one from the library below.
        </div>
      ) : (
        <div className="mb-4 space-y-2">
          {clip.effects.map((eff) => {
            const def = EFFECT_DEFS.find((d) => d.type === eff.type);
            if (!def) return null;
            const Icon = def.icon;
            const patch = (next: Partial<typeof eff>, label: string) =>
              updateClip(clip.id, { effects: clip.effects.map((e) => (e.id === eff.id ? { ...e, ...next } : e)) }, label);
            return (
              <div key={eff.id} className={`rounded-xl border p-2.5 ${eff.enabled ? 'border-line bg-elev/50' : 'border-line/60 bg-elev/20 opacity-60'}`}>
                <div className="mb-1.5 flex items-center gap-2">
                  <Icon size={14} style={{ color: def.accent }} />
                  <span className="flex-1 truncate text-[11.5px] font-semibold">{def.name}</span>
                  <button
                    type="button"
                    className={`h-4 w-4 rounded border ${eff.enabled ? 'border-accent bg-accent' : 'border-line2 bg-bg'}`}
                    title={eff.enabled ? 'Disable effect' : 'Enable effect'}
                    onClick={() => patch({ enabled: !eff.enabled }, 'Toggle effect')}
                  />
                  <button
                    type="button"
                    className="icon-btn is-danger h-5 w-5"
                    title="Remove effect"
                    onClick={() => updateClip(clip.id, { effects: clip.effects.filter((e) => e.id !== eff.id) }, 'Remove effect')}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
                <Slider
                  min={0}
                  max={100}
                  step={1}
                  value={eff.intensity}
                  unit="%"
                  compact
                  disabled={!eff.enabled}
                  onChange={(v) => patch({ intensity: v }, 'Adjust effect')}
                />
              </div>
            );
          })}
        </div>
      )}
      <div className="panel-title mb-1.5">Effect library</div>
      <div className="grid grid-cols-2 gap-1.5">
        {EFFECT_DEFS.map((def) => {
          const Icon = def.icon;
          const active = clip.effects.some((e) => e.type === def.type);
          return (
            <button
              key={def.type}
              type="button"
              draggable
              onDragStart={(e) => startDrag(e, { kind: 'effect', effect: def.type })}
              onDragEnd={endDrag}
              onClick={() => addEffect(def.type)}
              className={`flex cursor-grab flex-col items-start gap-1 rounded-xl border p-2 text-left transition active:cursor-grabbing ${
                active ? 'border-accent/40 bg-accent/10' : 'border-line bg-elev/40 hover:bg-hover'
              }`}
              title={`${def.blurb} · Click to add to the selected clip or drag onto any clip`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="flex h-6 w-6 items-center justify-center rounded-md" style={{ background: `${def.accent}22`, color: def.accent }}>
                  <Icon size={13} />
                </span>
                <Plus size={12} className="text-faint" />
              </div>
              <div className="text-[10.5px] font-semibold leading-tight">{def.name}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const FILTER_PRESETS: { name: string; values: Record<string, number> }[] = [
  { name: 'Original', values: {} },
  { name: 'Warm Film', values: { temperature: 32, saturation: 12, contrast: 8, shadows: -8 } },
  { name: 'Cool Night', values: { temperature: -38, contrast: 14, tint: -10, brightness: -4 } },
  { name: 'Vivid', values: { saturation: 38, vibrance: 28, contrast: 12 } },
  { name: 'Soft Fade', values: { contrast: -18, saturation: -10, brightness: 6, highlights: 8 } },
  { name: 'Noir', values: { saturation: -100, contrast: 20, shadows: -12 } },
];

function FiltersPanel() {
  const clip = useEditor((s) => (s.project && s.selection.length ? s.project.clips.find((c) => c.id === s.selection[s.selection.length - 1]) || null : null));
  const updateClip = useEditor((s) => s.updateClip);

  if (!clip) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 px-8 text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-elev text-faint"><SlidersHorizontal size={18} /></div>
        <div className="text-[12px] font-medium">Select a visual clip</div>
        <div className="text-[10.5px] leading-relaxed text-faint">Color grading is applied per clip, and even shows live in the preview.</div>
      </div>
    );
  }

  const setColor = (key: string, value: number) => {
    updateClip(clip.id, { color: { ...clip.color, [key]: value } }, 'Adjust color');
  };

  const applyPreset = (values: Record<string, number>) => {
    const zeros = Object.fromEntries(COLOR_SLIDERS.map((s) => [s.key, 0]));
    updateClip(clip.id, { color: { ...zeros, ...values } as unknown as Clip['color'] }, 'Apply color preset');
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto scroll-thin p-2.5">
      <div className="mb-3 grid grid-cols-3 gap-1.5">
        {FILTER_PRESETS.map((preset) => (
          <button
            key={preset.name}
            type="button"
            onClick={() => applyPreset(preset.values)}
            className="rounded-lg border border-line bg-elev/40 px-1.5 py-2 text-center text-[10px] font-medium text-muted transition hover:border-accent/50 hover:bg-accent/10 hover:text-ink"
          >
            {preset.name}
          </button>
        ))}
      </div>
      <div className="mb-2 flex items-center justify-between">
        <span className="panel-title">Manual adjustments</span>
        <button
          type="button"
          className="text-[10px] text-muted transition hover:text-accent"
          onClick={() => updateClip(clip.id, { color: { ...clip.color, brightness: 0, contrast: 0, saturation: 0, exposure: 0, temperature: 0, tint: 0, highlights: 0, shadows: 0, gamma: 0, vibrance: 0, hue: 0 } }, 'Reset color')}
        >
          Reset all
        </button>
      </div>
      <div className="space-y-0.5 rounded-xl border border-line bg-elev/30 p-2.5">
        {COLOR_SLIDERS.map((def) => (
          <Slider
            key={def.key}
            label={def.label}
            min={def.min}
            max={def.max}
            step={def.step}
            unit={def.unit}
            value={clip.color[def.key] ?? 0}
            onChange={(v) => setColor(def.key, v)}
          />
        ))}
      </div>
    </div>
  );
}

function StickersPanel() {
  const addShapeClip = useEditor((s) => s.addShapeClip);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto scroll-thin p-2.5">
      <div className="panel-title mb-2">Badges</div>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {STICKER_BADGES.map((badge) => (
          <button
            key={badge.label}
            type="button"
            draggable
            onDragStart={(e) =>
              startDrag(e, { kind: 'sticker', data: makeBadgeSticker(badge.label, badge.fill, badge.fg), name: badge.label })
            }
            onDragEnd={endDrag}
            onClick={() => addShapeClip(makeBadgeSticker(badge.label, badge.fill, badge.fg), 'sticker', badge.label)}
            title={`Add ${badge.label} · Click to add at the playhead or drag onto the timeline`}
            className="cursor-grab rounded-full border border-line px-2.5 py-1 text-[10px] font-extrabold tracking-wide transition hover:scale-105 hover:border-accent/50 active:cursor-grabbing"
            style={{ background: badge.fill, color: badge.fg }}
          >
            {badge.label}
          </button>
        ))}
      </div>
      <div className="panel-title mb-2">Emoji</div>
      <div className="grid grid-cols-8 gap-1">
        {STICKER_EMOJIS.map((emoji, i) => (
          <button
            key={`${emoji}-${i}`}
            type="button"
            draggable
            onDragStart={(e) => startDrag(e, { kind: 'sticker', data: makeEmojiSticker(emoji), name: emoji })}
            onDragEnd={endDrag}
            onClick={() => addShapeClip(makeEmojiSticker(emoji), 'sticker', emoji)}
            className="flex aspect-square cursor-grab items-center justify-center rounded-lg border border-line bg-elev/40 text-[17px] transition hover:scale-110 hover:border-accent/50 hover:bg-hover active:cursor-grabbing"
            title={`Add ${emoji} · Click to add at the playhead or drag onto the timeline`}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}

function ShapesPanel() {
  const addShapeClip = useEditor((s) => s.addShapeClip);
  const [fill, setFill] = useState('#7C6CFF');
  return (
    <div className="min-h-0 flex-1 overflow-y-auto scroll-thin p-2.5">
      <div className="mb-3 rounded-xl border border-line bg-elev/40 p-2.5">
        <ColorField label="Default fill" value={fill} onChange={setFill} />
        <p className="mt-2 text-[10px] leading-relaxed text-faint">Pick a color, then click a shape to drop it at the playhead with a gentle fade.</p>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {SHAPE_DEFS.map((def) => (
          <button
            key={def.shape}
            type="button"
            draggable
            onDragStart={(e) => startDrag(e, { kind: 'shape', data: makeShapeData(def.shape, { fill }), name: def.name })}
            onDragEnd={endDrag}
            onClick={() => {
              const data = makeShapeData(def.shape, { fill });
              useEditor.getState().addShapeClip(data, 'shape', def.name);
            }}
            title={`Add ${def.name} · Click to add at the playhead or drag onto the timeline`}
            className="group flex cursor-grab items-center gap-2 rounded-xl border border-line bg-elev/40 p-2 text-left transition hover:border-accent/50 hover:bg-hover active:cursor-grabbing"
          >
            <svg viewBox="0 0 40 28" width="40" height="28" className="shrink-0 rounded-md bg-bg/70">
              <ShapeGlyph shape={def.shape} fill={fill === '#FFFFFF' ? '#cbd5e1' : fill} />
            </svg>
            <span className="truncate text-[10.5px] font-medium">{def.name}</span>
          </button>
        ))}
      </div>
      <div className="mt-3">
        <div className="panel-title mb-1.5">Quick palette</div>
        <div className="flex flex-wrap gap-1.5">
          {SHAPE_PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Use ${c}`}
              onClick={() => setFill(c)}
              className={`h-6 w-6 rounded-full border-2 transition ${fill.toUpperCase() === c.toUpperCase() ? 'scale-110 border-white' : 'border-line2'}`}
              style={{ background: c }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function ShapeGlyph({ shape, fill }: { shape: (typeof SHAPE_DEFS)[number]['shape']; fill: string }) {
  switch (shape) {
    case 'circle':
      return <circle cx="20" cy="14" r="9" fill={fill} />;
    case 'ring':
      return <circle cx="20" cy="14" r="9" fill="none" stroke={fill} strokeWidth="4" />;
    case 'triangle':
      return <polygon points="20,4 33,24 7,24" fill={fill} />;
    case 'star':
      return <polygon points="20,3 23.5,10.6 31.8,11.7 25.7,17.5 27.3,25.8 20,21.9 12.7,25.8 14.3,17.5 8.2,11.7 16.5,10.6" fill={fill} />;
    case 'diamond':
      return <polygon points="20,3 32,14 20,25 8,14" fill={fill} />;
    case 'heart':
      return <path d="M20 24 C13 19 7 15 7 10.5 C7 6.6 12 5 16 8 C18 6 22 6 24 8 C28 5 33 6.6 33 10.5 C33 15 27 19 20 24Z" fill={fill} />;
    case 'arrowRight':
      return <path d="M5 11h17V7l12 7-12 7v-4H5z" fill={fill} />;
    case 'arrowLeft':
      return <path d="M35 11H18V7L6 14l12 7v-4h17z" fill={fill} />;
    case 'speechBubble':
      return <path d="M7 6h26a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H20l-7 5v-5H7a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3Z" fill={fill} />;
    case 'pill':
      return <rect x="5" y="8" width="30" height="12" rx="6" fill={fill} />;
    case 'line':
      return <rect x="4" y="12" width="32" height="4" rx="2" fill={fill} />;
    case 'check':
      return <path d="M8 15l7 6 16-15" fill="none" stroke={fill} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />;
    case 'play':
      return <path d="M12 5l19 9-19 9z" fill={fill} />;
    case 'cross':
      return <path d="M10 6l20 16M30 6L10 22" stroke={fill} strokeWidth="4.5" strokeLinecap="round" />;
    case 'badge':
      return <rect x="4" y="7" width="32" height="14" rx="7" fill={fill} />;
    case 'roundedRect':
      return <rect x="6" y="6" width="28" height="16" rx="5" fill={fill} />;
    default:
      return <rect x="6" y="6" width="28" height="16" rx="1.5" fill={fill} />;
  }
}

export function LeftPanel() {
  const tab = useEditor((s) => s.leftTab);
  const title = PANEL_TITLES[tab];

  return (
    <aside className="flex w-[300px] shrink-0 flex-col border-r border-line bg-panel">
      <div className="border-b border-line px-3 pb-2.5 pt-3">
        <h2 className="font-display text-[13px] font-semibold tracking-tight">{title.title}</h2>
        <p className="mt-0.5 text-[10.5px] text-faint">{title.sub}</p>
      </div>
      {tab === 'media' && <MediaPanel />}
      {tab === 'audio' && <MediaPanel audioOnly />}
      {tab === 'text' && <TextPanel />}
      {tab === 'transitions' && <TransitionPanel />}
      {tab === 'effects' && <EffectsPanel />}
      {tab === 'filters' && <FiltersPanel />}
      {tab === 'stickers' && <StickersPanel />}
      {tab === 'assets' && <ShapesPanel />}
    </aside>
  );
}
