import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  Eye,
  EyeOff,
  LoaderCircle,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Film,
} from 'lucide-react';
import type { Clip, MediaItem, Project, Track } from '../types';
import { fileUrl } from '../lib/tauri';
import { clamp, formatClock } from '../lib/utils';
import {
  audioGainAt,
  glowFilterDefs,
  visualPaintOrder,
  type VisualState,
} from '../lib/previewMath';
import { useEditor } from '../store/useEditor';

const GRAIN_URL =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.86' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.65'/%3E%3C/svg%3E\")";

function usePlaybackClock() {
  const playing = useEditor((s) => s.playing);
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const st = useEditor.getState();
      if (!st.playing || !st.project) return;
      const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
      last = now;
      let duration = 0;
      for (const c of st.project.clips) duration = Math.max(duration, c.start + c.duration);
      const next = st.time + dt;
      if (next >= duration - 0.0005) {
        st.setTime(duration);
        st.setPlaying(false);
        return;
      }
      st.setTime(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
}

function useStageFit(stageRef: React.RefObject<HTMLDivElement | null>, W: number, H: number) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      setBox((prev) => (prev.w === r.width && prev.h === r.height ? prev : { w: r.width, h: r.height }));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [stageRef]);
  const pad = 28;
  const fw = Math.max(40, box.w - pad * 2);
  const fh = Math.max(40, box.h - pad * 2);
  return { fit: Math.min(fw / W, fh / H), box };
}

function sourceForClip(media: MediaItem | undefined, quality: 'auto' | 'full' | 'proxy'): { src: string; preparing: boolean } {
  if (!media) return { src: '', preparing: false };
  if (media.kind === 'image') return { src: fileUrl(media.path), preparing: false };
  const useProxy = !!media.proxyPath && (quality === 'proxy' || (quality === 'auto' && !media.webPlayable));
  const path = useProxy ? media.proxyPath : media.path;
  const preparing = media.kind === 'video' && !media.webPlayable && !media.proxyPath;
  return { src: fileUrl(path), preparing };
}

function OverlayLayers({ state, original }: { state: VisualState; original: boolean }) {
  return (
    <>
      {!original && state.tempTint && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: state.tempTint.color, opacity: state.tempTint.opacity, mixBlendMode: 'soft-light' }}
        />
      )}
      {!original && state.tintTint && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: state.tintTint.color, opacity: state.tintTint.opacity, mixBlendMode: 'soft-light' }}
        />
      )}
      {!original && state.vignette > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(ellipse at center, transparent ${Math.round(68 - state.vignette * 38)}%, rgba(0,0,0,${(0.25 + state.vignette * 0.6).toFixed(3)}) 115%)`,
          }}
        />
      )}
      {!original && state.grain > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ backgroundImage: GRAIN_URL, backgroundSize: '180px 180px', opacity: state.grain * 0.5, mixBlendMode: 'overlay' }}
        />
      )}
      {state.white > 0.004 && <div className="pointer-events-none absolute inset-0 bg-white" style={{ opacity: state.white }} />}
    </>
  );
}

function mediaStyle(state: VisualState, original: boolean): CSSProperties {
  return {
    position: 'absolute',
    left: state.inner.left,
    top: state.inner.top,
    width: state.inner.width,
    height: state.inner.height,
    maxWidth: 'none',
    filter: !original && state.filter ? state.filter : undefined,
  };
}

function AudioLayer({
  clip,
  track,
  anySolo,
  time,
  playing,
  previewMuted,
  previewVolume,
}: {
  clip: Clip;
  track: Track;
  anySolo: boolean;
  time: number;
  playing: boolean;
  previewMuted: boolean;
  previewVolume: number;
}) {
  const media = useEditor((s) => s.project?.media.find((m) => m.id === clip.mediaId));
  const ref = useRef<HTMLAudioElement>(null);
  const local = time - clip.start;
  const soloSilenced = anySolo && !track.solo;
  const gain = soloSilenced ? 0 : Math.max(0, audioGainAt(clip, track.volume, local, clip.duration)) * (previewMuted ? 0 : previewVolume);
  const muted = soloSilenced || track.muted || clip.muted || gain <= 0.0001;
  const target = clamp(clip.inPoint + local * (clip.speed || 1), 0, Math.max(0, (media?.duration || 0) - 0.02));

  useEffect(() => {
    const el = ref.current;
    if (!el || !media) return;
    el.volume = clamp(gain, 0, 1);
    el.muted = muted;
    el.playbackRate = clamp(clip.speed || 1, 0.25, 4);
    if (el.readyState >= 1 && (playing ? Math.abs(el.currentTime - target) > 0.2 : Math.abs(el.currentTime - target) > 0.015)) {
      try {
        el.currentTime = target;
      } catch {
        /* metadata not ready */
      }
    }
    if (playing && !muted) {
      void el.play().catch(() => undefined);
    } else {
      el.pause();
    }
  }, [gain, media, muted, playing, target, clip.speed]);

  if (!media) return null;
  return <audio ref={ref} src={fileUrl(media.path)} preload="auto" className="hidden" />;
}

function VisualLayer({
  clip,
  track,
  state,
  project,
  time,
  playing,
  previewQuality,
  previewVolume,
  previewMuted,
  previewOriginal,
  selected,
}: {
  clip: Clip;
  track: Track;
  state: VisualState;
  project: Project;
  time: number;
  playing: boolean;
  previewQuality: 'auto' | 'full' | 'proxy';
  previewVolume: number;
  previewMuted: boolean;
  previewOriginal: boolean;
  selected: boolean;
}) {
  const media = project.media.find((m) => m.id === clip.mediaId);
  const videoRef = useRef<HTMLVideoElement>(null);
  const srcInfo = sourceForClip(media, previewQuality);
  const local = time - clip.start;
  const target = media ? clamp(clip.inPoint + local * (clip.speed || 1), 0, Math.max(0, media.duration - 0.02)) : 0;
  const gain = media?.hasAudio && !track.muted && !clip.muted ? Math.max(0, audioGainAt(clip, track.volume, local, clip.duration)) * (previewMuted ? 0 : previewVolume) : 0;

  useEffect(() => {
    const el = videoRef.current;
    if (!el || clip.kind !== 'video' || !srcInfo.src) return;
    el.playbackRate = clamp(clip.speed || 1, 0.25, 4);
    el.volume = clamp(gain, 0, 1);
    el.muted = gain <= 0.0001;
    if (el.readyState >= 1 && (playing ? Math.abs(el.currentTime - target) > 0.18 : Math.abs(el.currentTime - target) > 0.012)) {
      try {
        el.currentTime = target;
      } catch {
        /* metadata not ready */
      }
    }
    if (playing && gain > 0) {
      void el.play().catch(() => undefined);
    } else if (!playing) {
      el.pause();
    }
  }, [clip.kind, clip.speed, gain, playing, srcInfo.src, target]);

  const wrapperStyle: CSSProperties = {
    position: 'absolute',
    left: state.left,
    top: state.top,
    width: state.width,
    height: state.height,
    opacity: state.opacity,
    transform: `rotate(${state.rotate}deg)`,
    transformOrigin: 'center center',
    cursor: 'pointer',
  };

  const innerStyle = mediaStyle(state, previewOriginal);

  if (clip.kind === 'video') {
    return (
      <div style={wrapperStyle} data-clip-id={clip.id} onClick={(e) => { e.stopPropagation(); useEditor.getState().select([clip.id]); }}>
        <div className="absolute inset-0 overflow-hidden" style={{ filter: innerStyle.filter }}>
          {srcInfo.preparing || !media ? (
            <div className="flex h-full w-full items-center justify-center bg-[#0b0f19] text-[11px] text-white/60">
              <LoaderCircle size={14} className="mr-1.5 animate-spin" /> Preparing preview…
            </div>
          ) : (
            <video
              ref={videoRef}
              src={srcInfo.src}
              style={{ position: 'absolute', left: state.inner.left, top: state.inner.top, width: state.inner.width, height: state.inner.height, maxWidth: 'none', objectFit: 'fill' }}
              preload="auto"
              playsInline
              muted={gain <= 0.0001}
            />
          )}
          <OverlayLayers state={state} original={previewOriginal} />
        </div>
        {selected && <div className="pointer-events-none absolute -inset-px rounded-[1px] border border-accent shadow-[0_0_0_1px_rgba(124,108,255,0.35)]" />}
      </div>
    );
  }

  if (clip.kind === 'image') {
    return (
      <div style={wrapperStyle} data-clip-id={clip.id} onClick={(e) => { e.stopPropagation(); useEditor.getState().select([clip.id]); }}>
        <div className="relative h-full w-full overflow-hidden">
          {media ? (
            <img src={innerStyle.left !== undefined && state.inner.width !== state.width ? fileUrl(media.path) : srcInfo.src} alt={clip.name} style={innerStyle as CSSProperties} draggable={false} />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-elev text-[10px] text-faint">Image unavailable</div>
          )}
          <OverlayLayers state={state} original={previewOriginal} />
        </div>
        {selected && <div className="pointer-events-none absolute -inset-px border border-accent shadow-[0_0_0_1px_rgba(124,108,255,0.35)]" />}
      </div>
    );
  }

  // text / shape / sticker overlays arrive as full-frame transparent PNGs
  return (
    <div style={wrapperStyle} data-clip-id={clip.id} onClick={(e) => { e.stopPropagation(); useEditor.getState().select([clip.id]); }}>
      <div className="relative h-full w-full overflow-hidden">
        {clip.textOverlayPath ? (
          <img
            src={fileUrl(clip.textOverlayPath)}
            alt={clip.name}
            draggable={false}
            style={{
              position: 'absolute',
              left: state.inner.left,
              top: state.inner.top,
              width: state.inner.width,
              height: state.inner.height,
              maxWidth: 'none',
              filter: !previewOriginal && state.filter ? state.filter : undefined,
            }}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 text-[11px] text-white/75 backdrop-blur">
              <LoaderCircle size={12} className="animate-spin" /> Preparing {clip.overlayKind === 'sticker' ? 'sticker' : clip.overlayKind === 'shape' ? 'shape' : 'text'}…
            </span>
          </div>
        )}
        <OverlayLayers state={state} original={previewOriginal} />
        {selected && <div className="pointer-events-none absolute -inset-px border border-accent/90 shadow-[0_0_0_1px_rgba(124,108,255,0.3)]" />}
      </div>
    </div>
  );
}

export function Preview() {
  usePlaybackClock();
  const project = useEditor((s) => s.project);
  const time = useEditor((s) => s.time);
  const playing = useEditor((s) => s.playing);
  const selection = useEditor((s) => s.selection);
  const previewQuality = useEditor((s) => s.previewQuality);
  const previewOriginal = useEditor((s) => s.previewOriginal);
  const previewVolume = useEditor((s) => s.previewVolume);
  const previewMuted = useEditor((s) => s.previewMuted);
  const previewFullscreen = useEditor((s) => s.previewFullscreen);
  const overlayPending = useEditor((s) => s.overlayPending);
  const setPreviewQuality = useEditor((s) => s.setPreviewQuality);
  const setPreviewOriginal = useEditor((s) => s.setPreviewOriginal);
  const setPreviewVolume = useEditor((s) => s.setPreviewVolume);
  const setPreviewMuted = useEditor((s) => s.setPreviewMuted);
  const setPreviewFullscreen = useEditor((s) => s.setPreviewFullscreen);
  const setTime = useEditor((s) => s.setTime);
  const togglePlay = useEditor((s) => s.togglePlay);
  const stepFrame = useEditor((s) => s.stepFrame);
  const setLeftTab = useEditor((s) => s.setLeftTab);

  const stageRef = useRef<HTMLDivElement>(null);
  const W = project?.settings.width || 1920;
  const H = project?.settings.height || 1080;
  const { fit } = useStageFit(stageRef, W, H);

  const duration = useMemo(() => {
    if (!project) return 0;
    let d = 0;
    for (const c of project.clips) d = Math.max(d, c.start + c.duration);
    return d;
  }, [project]);

  const glowDefs = useMemo(() => (project ? glowFilterDefs(project.clips) : ''), [project]);

  const layers = useMemo(() => {
    if (!project) return [];
    return visualPaintOrder(project, time);
  }, [project, time]);

  const audioLayers = useMemo(() => {
    if (!project) return [];
    const out: { clip: Clip; track: Track }[] = [];
    for (const clip of project.clips) {
      if (clip.kind !== 'audio') continue;
      const track = project.tracks.find((t) => t.id === clip.trackId);
      if (!track || track.hidden) continue;
      if (time >= clip.start - 0.0005 && time < clip.start + clip.duration - 0.0005) out.push({ clip, track });
    }
    return out;
  }, [project, time]);

  if (!project) return null;

  const selectedVisual = layers.find((l) => selection.includes(l.clip.id));
  const hasVisual = layers.length > 0;
  const anySolo = project.tracks.some((t) => t.solo);
  const [snapGuide, setSnapGuide] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });

  const startCanvasDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    mode: 'move' | 'scale' | 'rotate'
  ) => {
    if (!selectedVisual || e.button !== 0) return;
    if (selectedVisual.track.locked) return;
    e.preventDefault();
    e.stopPropagation();

    const clip = selectedVisual.clip;
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const startT = { ...clip.transform };
    const cx = selectedVisual.state.left + selectedVisual.state.width / 2;
    const cy = selectedVisual.state.top + selectedVisual.state.height / 2;
    const stageRect = e.currentTarget.closest('[data-canvas-stage]')?.getBoundingClientRect();
    const startAngle = stageRect
      ? Math.atan2(
          (e.clientY - stageRect.top) / fit - cy,
          (e.clientX - stageRect.left) / fit - cx
        )
      : 0;
    const startDist = stageRect
      ? Math.hypot(
          (e.clientX - stageRect.left) / fit - cx,
          (e.clientY - stageRect.top) / fit - cy
        )
      : 1;

    let began = false;
    const onMove = (ev: PointerEvent) => {
      if (!began) {
        began = true;
        useEditor.getState().beginTx(
          mode === 'move' ? 'Move clip' : mode === 'scale' ? 'Scale clip' : 'Rotate clip'
        );
      }
      if (mode === 'move') {
        const dx = (ev.clientX - startClientX) / fit;
        const dy = (ev.clientY - startClientY) / fit;
        let nx = Math.round(startT.x + dx);
        let ny = Math.round(startT.y + dy);
        const snapX = Math.abs(nx) <= 8;
        const snapY = Math.abs(ny) <= 8;
        if (snapX) nx = 0;
        if (snapY) ny = 0;
        setSnapGuide({ x: snapX, y: snapY });
        useEditor.getState().updateClip(clip.id, {
          transform: { ...startT, x: nx, y: ny },
        });
      } else if (mode === 'scale' && stageRect) {
        const dist = Math.hypot(
          (ev.clientX - stageRect.left) / fit - cx,
          (ev.clientY - stageRect.top) / fit - cy
        );
        const ratio = startDist > 4 ? dist / startDist : 1;
        const nextScale = clamp(Math.round(startT.scale * ratio * 100) / 100, 0.1, 4);
        useEditor.getState().updateClip(clip.id, {
          transform: { ...startT, scale: nextScale },
        });
      } else if (mode === 'rotate' && stageRect) {
        const angle = Math.atan2(
          (ev.clientY - stageRect.top) / fit - cy,
          (ev.clientX - stageRect.left) / fit - cx
        );
        let deg = startT.rotation + ((angle - startAngle) * 180) / Math.PI;
        while (deg > 180) deg -= 360;
        while (deg < -180) deg += 360;
        for (const target of [0, 45, -45, 90, -90, 180, -180]) {
          if (Math.abs(deg - target) <= 3) {
            deg = target;
            break;
          }
        }
        useEditor.getState().updateClip(clip.id, {
          transform: { ...startT, rotation: Math.round(deg) },
        });
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setSnapGuide({ x: false, y: false });
      if (began) useEditor.getState().endTx();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <section
      className={`flex min-h-0 min-w-0 flex-1 flex-col bg-bg ${previewFullscreen ? 'fixed inset-0 z-[80]' : ''}`}
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).closest('button, select, input')) return;
        setPreviewFullscreen(!previewFullscreen);
      }}
    >
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-line bg-panel/60 px-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted">Preview</span>
          <span className="rounded-md border border-line bg-elev/60 px-1.5 py-0.5 text-[9.5px] tabular-nums text-faint">
            {W}×{H} · {project.settings.fps} fps
          </span>
          {overlayPending && (
            <span className="inline-flex items-center gap-1 text-[10px] text-accent">
              <LoaderCircle size={11} className="animate-spin" /> Rendering overlays
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            className={`btn h-7 gap-1 px-2 text-[10.5px] ${previewOriginal ? 'border-accent/50 bg-accent/15 text-accent' : ''}`}
            title="Preview the source without color adjustments and effects"
            onClick={() => setPreviewOriginal(!previewOriginal)}
          >
            {previewOriginal ? <Eye size={12} /> : <EyeOff size={12} />}
            Original
          </button>
          <select
            className="input h-7 w-[92px] px-2 py-0 text-[10.5px]"
            value={previewQuality}
            title="Preview quality"
            onChange={(e) => setPreviewQuality(e.target.value as typeof previewQuality)}
          >
            <option value="auto">Auto quality</option>
            <option value="full">Full quality</option>
            <option value="proxy">Proxy</option>
          </select>
          <button
            type="button"
            className="icon-btn h-7 w-7"
            title={previewFullscreen ? 'Exit full screen preview (Esc)' : 'Full screen preview (F)'}
            onClick={() => setPreviewFullscreen(!previewFullscreen)}
          >
            {previewFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </button>
        </div>
      </div>

      <div
        ref={stageRef}
        className="preview-stage relative flex min-h-0 flex-1 items-center justify-center overflow-hidden"
        onClick={() => useEditor.getState().select([])}
      >
        <div
          className="relative shrink-0 overflow-hidden shadow-[0_20px_60px_-15px_rgba(0,0,0,0.75)] ring-1 ring-black/60"
          style={{
            width: W * fit,
            height: H * fit,
            background: project.settings.background || '#000000',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            data-canvas-stage
            className="absolute left-0 top-0 origin-top-left"
            style={{ width: W, height: H, transform: `scale(${fit})`, background: project.settings.background || '#000000' }}
          >
            <svg width="0" height="0" className="absolute" aria-hidden="true">
              <defs dangerouslySetInnerHTML={{ __html: glowDefs }} />
            </svg>

            {!hasVisual && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center">
                <div className="flex h-[64px] w-[64px] items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-white/35">
                  <Film size={28} />
                </div>
                <div>
                  <div className="font-display text-[30px] font-semibold text-white/70">Nothing at the playhead</div>
                  <div className="mt-1 text-[17px] text-white/35">Move the playhead over a clip, or add media to begin.</div>
                </div>
                <button
                  type="button"
                  className="pointer-events-auto mt-1 rounded-lg border border-white/15 bg-white/10 px-5 py-2 text-[17px] font-medium text-white/85 transition hover:bg-white/15"
                  onClick={() => setLeftTab('media')}
                >
                  Open Media Library
                </button>
              </div>
            )}

            {layers.map(({ clip, track, state }) => (
              <VisualLayer
                key={clip.id}
                clip={clip}
                track={track}
                state={state}
                project={project}
                time={time}
                playing={playing}
                previewQuality={previewQuality}
                previewVolume={previewVolume}
                previewMuted={previewMuted}
                previewOriginal={previewOriginal}
                selected={selection.includes(clip.id)}
              />
            ))}

            {snapGuide.x && (
              <div className="pointer-events-none absolute bottom-0 top-0 w-[1.5px] bg-accent/80" style={{ left: W / 2 }} />
            )}
            {snapGuide.y && (
              <div className="pointer-events-none absolute left-0 right-0 h-[1.5px] bg-accent/80" style={{ top: H / 2 }} />
            )}

            {selectedVisual && (
              <div
                className={`absolute ${selectedVisual.track.locked ? 'pointer-events-none' : 'cursor-move'}`}
                style={{
                  left: selectedVisual.state.left,
                  top: selectedVisual.state.top,
                  width: selectedVisual.state.width,
                  height: selectedVisual.state.height,
                  transform: `rotate(${selectedVisual.state.rotate}deg)`,
                }}
                onPointerDown={(e) => startCanvasDrag(e, 'move')}
              >
                {!selectedVisual.track.locked && (
                  <>
                    <div
                      className="absolute left-1/2 -top-[28px] h-[28px] w-[1.5px] -translate-x-1/2 bg-accent/85 pointer-events-none"
                    />
                    <div
                      title="Drag to rotate"
                      className="absolute left-1/2 -top-[34px] h-[12px] w-[12px] -translate-x-1/2 cursor-grab rounded-full border-2 border-accent bg-bg shadow"
                      onPointerDown={(e) => startCanvasDrag(e, 'rotate')}
                    />
                    <div
                      title="Drag to scale"
                      className="absolute -left-[5px] -top-[5px] h-[11px] w-[11px] cursor-nwse-resize border-2 border-accent bg-bg"
                      onPointerDown={(e) => startCanvasDrag(e, 'scale')}
                    />
                    <div
                      title="Drag to scale"
                      className="absolute -right-[5px] -top-[5px] h-[11px] w-[11px] cursor-nesw-resize border-2 border-accent bg-bg"
                      onPointerDown={(e) => startCanvasDrag(e, 'scale')}
                    />
                    <div
                      title="Drag to scale"
                      className="absolute -bottom-[5px] -left-[5px] h-[11px] w-[11px] cursor-nesw-resize border-2 border-accent bg-bg"
                      onPointerDown={(e) => startCanvasDrag(e, 'scale')}
                    />
                    <div
                      title="Drag to scale"
                      className="absolute -bottom-[5px] -right-[5px] h-[11px] w-[11px] cursor-nwse-resize border-2 border-accent bg-bg"
                      onPointerDown={(e) => startCanvasDrag(e, 'scale')}
                    />
                  </>
                )}
                <div className="pointer-events-none absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap rounded bg-accent px-2 py-[3px] text-[13px] font-semibold leading-none text-white">
                  {selectedVisual.clip.name}
                </div>
              </div>
            )}
          </div>
        </div>

        {audioLayers.map(({ clip, track }) => (
          <AudioLayer
            key={clip.id}
            clip={clip}
            track={track}
            anySolo={anySolo}
            time={time}
            playing={playing}
            previewMuted={previewMuted}
            previewVolume={previewVolume}
          />
        ))}
      </div>

      <div className="flex h-[52px] shrink-0 items-center gap-2 border-t border-line bg-panel/75 px-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="icon-btn h-8 w-8"
            title="Jump to previous edit point"
            onClick={() => {
              const points = project.clips.map((c) => c.start).filter((t) => t < time - 0.02);
              setTime(points.length ? Math.max(...points) : 0);
            }}
          >
            <SkipBack size={15} />
          </button>
          <button type="button" className="icon-btn h-8 w-8" title="Previous frame (←)" onClick={() => stepFrame(-1)}>
            <RotateCcw size={14} />
          </button>
          <button
            type="button"
            className="mx-0.5 flex h-9 w-9 items-center justify-center rounded-full bg-accent text-white shadow-[0_4px_16px_-4px_rgba(124,108,255,0.9)] transition hover:scale-105 hover:brightness-110 disabled:opacity-40"
            title={playing ? 'Pause (Space)' : 'Play (Space)'}
            disabled={duration <= 0}
            onClick={togglePlay}
          >
            {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" className="ml-0.5" />}
          </button>
          <button type="button" className="icon-btn h-8 w-8" title="Next frame (→)" onClick={() => stepFrame(1)}>
            <RotateCw size={14} />
          </button>
          <button
            type="button"
            className="icon-btn h-8 w-8"
            title="Jump to next edit point"
            onClick={() => {
              const points = project.clips.map((c) => c.start + c.duration).filter((t) => t > time + 0.02);
              setTime(points.length ? Math.min(...points) : duration);
            }}
          >
            <SkipForward size={15} />
          </button>
        </div>

        <div className="ml-1 flex items-baseline gap-1.5 font-mono tabular-nums">
          <span className="text-[12.5px] font-semibold text-ink">{formatClock(time)}</span>
          <span className="text-[10.5px] text-faint">/ {formatClock(duration)}</span>
        </div>

        <div className="flex-1" />

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className="icon-btn h-7 w-7"
            title={previewMuted ? 'Unmute preview' : 'Mute preview'}
            onClick={() => setPreviewMuted(!previewMuted)}
          >
            {previewMuted || previewVolume <= 0.001 ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </button>
          <input
            type="range"
            className={`rng w-[84px] ${previewMuted ? 'opacity-40' : ''}`}
            min={0}
            max={1}
            step={0.01}
            value={previewMuted ? 0 : previewVolume}
            style={{ ['--pct' as string]: `${(previewMuted ? 0 : previewVolume) * 100}%` }}
            title={`Preview volume ${Math.round(previewVolume * 100)}%`}
            onChange={(e) => {
              const v = Number(e.target.value);
              setPreviewMuted(v <= 0.001);
              setPreviewVolume(v);
            }}
          />
          <span className="w-7 text-right text-[10px] tabular-nums text-faint">{Math.round((previewMuted ? 0 : previewVolume) * 100)}%</span>
        </div>
      </div>
    </section>
  );
}
