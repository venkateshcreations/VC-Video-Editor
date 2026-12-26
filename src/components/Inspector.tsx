import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AudioLines,
  Copy,
  Eye,
  EyeOff,
  Film,
  Palette,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Trash2,
  Type,
  Volume2,
  Wand2,
} from 'lucide-react';
import type { Clip, EffectType, ShapeType, TransitionType } from '../types';
import {
  BG_SWATCHES,
  COLOR_DEFAULTS,
  COLOR_SLIDERS,
  EFFECT_DEFS,
  NEW_PROJECT_PRESETS,
  PROJECT_FPS_OPTIONS,
  SHAPE_DEFS,
  SHAPE_PALETTE,
  TEXT_FONT_FAMILIES,
  TEXT_FONT_WEIGHTS,
  TRANSITION_DEFS,
  newId,
} from '../constants';
import { clamp, formatClock, projectDuration, round } from '../lib/utils';
import { useEditor } from '../store/useEditor';
import { ColorField, Field, NumField, Section, Slider, Toggle } from './inputs';

function SwatchRow({
  swatches,
  value,
  onSelect,
}: {
  swatches: string[];
  value: string;
  onSelect: (hex: string) => void;
}) {
  return (
    <div className="mt-1.5 flex flex-wrap gap-1">
      {swatches.map((hex) => (
        <button
          key={hex}
          type="button"
          title={hex}
          className={`h-4 w-4 rounded border transition-transform hover:scale-110 ${
            value.toUpperCase() === hex.toUpperCase() ? 'border-accent ring-1 ring-accent' : 'border-line2'
          }`}
          style={{ backgroundColor: hex }}
          onClick={() => onSelect(hex)}
        />
      ))}
    </div>
  );
}

function ProjectInspector() {
  const project = useEditor((s) => s.project);
  const updateProjectName = useEditor((s) => s.updateProjectName);
  const updateProjectSettings = useEditor((s) => s.updateProjectSettings);
  const setModal = useEditor((s) => s.setModal);

  if (!project) return null;
  const duration = projectDuration(project);

  return (
    <div className="flex-1 overflow-y-auto scroll-thin p-3 space-y-1">
      <div className="pb-2">
        <div className="panel-title">Project</div>
        <div className="mt-2">
          <Field label="Project Name">
            <input
              type="text"
              className="input"
              value={project.name}
              onChange={(e) => updateProjectName(e.target.value)}
            />
          </Field>
        </div>
      </div>

      <Section title="Canvas & Frame Rate">
        <div className="grid grid-cols-2 gap-2">
          <Field label="Width">
            <NumField
              value={project.settings.width}
              min={160}
              max={7680}
              step={2}
              unit="px"
              onChange={(v) => updateProjectSettings({ width: Math.max(160, Math.round(v / 2) * 2) })}
            />
          </Field>
          <Field label="Height">
            <NumField
              value={project.settings.height}
              min={160}
              max={4320}
              step={2}
              unit="px"
              onChange={(v) => updateProjectSettings({ height: Math.max(160, Math.round(v / 2) * 2) })}
            />
          </Field>
        </div>

        <Field label="Aspect Presets">
          <div className="grid grid-cols-2 gap-1.5">
            {NEW_PROJECT_PRESETS.slice(0, 4).map((preset) => {
              const active =
                project.settings.width === preset.width && project.settings.height === preset.height;
              return (
                <button
                  key={preset.name}
                  type="button"
                  className={`rounded-md border px-2 py-1 text-left text-[11px] transition-colors ${
                    active
                      ? 'border-accent/50 bg-accent/15 text-ink'
                      : 'border-line bg-elev/70 text-muted hover:border-line2 hover:text-ink'
                  }`}
                  onClick={() => updateProjectSettings({ width: preset.width, height: preset.height })}
                >
                  <div className="font-medium truncate">{preset.name}</div>
                  <div className="text-[10px] text-faint">
                    {preset.width}x{preset.height}
                  </div>
                </button>
              );
            })}
          </div>
        </Field>

        <Field label="Frame Rate">
          <select
            className="input"
            value={project.settings.fps}
            onChange={(e) => updateProjectSettings({ fps: Number(e.target.value) })}
          >
            {PROJECT_FPS_OPTIONS.map((fps) => (
              <option key={fps} value={fps}>
                {fps} fps
              </option>
            ))}
          </select>
        </Field>

        <Field label="Background">
          <ColorField
            value={project.settings.background}
            onChange={(background) => updateProjectSettings({ background })}
          />
          <SwatchRow
            swatches={BG_SWATCHES}
            value={project.settings.background}
            onSelect={(background) => updateProjectSettings({ background })}
          />
        </Field>
      </Section>

      <Section title="Summary">
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="rounded-lg border border-line bg-elev/60 p-2">
            <div className="text-faint">Duration</div>
            <div className="mt-0.5 font-mono font-semibold text-ink">{formatClock(duration)}</div>
          </div>
          <div className="rounded-lg border border-line bg-elev/60 p-2">
            <div className="text-faint">Clips</div>
            <div className="mt-0.5 font-mono font-semibold text-ink">{project.clips.length}</div>
          </div>
          <div className="rounded-lg border border-line bg-elev/60 p-2">
            <div className="text-faint">Tracks</div>
            <div className="mt-0.5 font-mono font-semibold text-ink">{project.tracks.length}</div>
          </div>
          <div className="rounded-lg border border-line bg-elev/60 p-2">
            <div className="text-faint">Media Assets</div>
            <div className="mt-0.5 font-mono font-semibold text-ink">{project.media.length}</div>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-primary w-full mt-2"
          onClick={() => setModal({ type: 'export' })}
        >
          Export Video
        </button>
      </Section>
    </div>
  );
}

function MultiSelectionInspector({ clips }: { clips: Clip[] }) {
  const duplicateSelection = useEditor((s) => s.duplicateSelection);
  const deleteSelection = useEditor((s) => s.deleteSelection);
  const select = useEditor((s) => s.select);
  const updateClips = useEditor((s) => s.updateClips);
  const time = useEditor((s) => s.time);

  return (
    <div className="flex-1 overflow-y-auto scroll-thin p-3 space-y-3">
      <div>
        <div className="panel-title">Multiple Selection</div>
        <div className="mt-1 text-[13px] font-semibold">{clips.length} clips selected</div>
        <div className="mt-0.5 text-[11px] text-muted">
          Use batch actions below or select a single clip to edit detailed properties.
        </div>
      </div>

      <div className="space-y-1.5">
        <button type="button" className="btn btn-soft w-full justify-start" onClick={duplicateSelection}>
          <Copy size={13} />
          Duplicate Selected
        </button>
        <button
          type="button"
          className="btn btn-soft w-full justify-start"
          onClick={() =>
            updateClips(
              clips.map((c) => ({ id: c.id, patch: { start: Math.max(0, round(time, 3)) } })),
              'Align clips to playhead'
            )
          }
        >
          <Scissors size={13} />
          Align Start to Playhead
        </button>
        <button
          type="button"
          className="btn btn-danger w-full justify-start"
          onClick={() => deleteSelection(false)}
        >
          <Trash2 size={13} />
          Delete Selected
        </button>
        <button
          type="button"
          className="btn btn-danger w-full justify-start"
          onClick={() => deleteSelection(true)}
        >
          <Trash2 size={13} />
          Ripple Delete Selected
        </button>
        <button type="button" className="btn btn-ghost w-full" onClick={() => select([])}>
          Clear Selection
        </button>
      </div>
    </div>
  );
}

export function Inspector() {
  const project = useEditor((s) => s.project);
  const selection = useEditor((s) => s.selection);
  const updateClip = useEditor((s) => s.updateClip);
  const beginTx = useEditor((s) => s.beginTx);
  const endTx = useEditor((s) => s.endTx);
  const time = useEditor((s) => s.time);
  const toggleKeyframe = useEditor((s) => s.toggleKeyframe);
  const clearKeyframes = useEditor((s) => s.clearKeyframes);
  const duplicateSelection = useEditor((s) => s.duplicateSelection);
  const deleteSelection = useEditor((s) => s.deleteSelection);
  const detachAudio = useEditor((s) => s.detachAudio);
  const reverseClip = useEditor((s) => s.reverseClip);
  const freezeFrameClip = useEditor((s) => s.freezeFrameClip);
  const enhanceClipAudio = useEditor((s) => s.enhanceClipAudio);
  const normalizeClipAudio = useEditor((s) => s.normalizeClipAudio);
  const busyLabel = useEditor((s) => s.busyLabel);

  const selectedClips = project
    ? project.clips.filter((c) => selection.includes(c.id))
    : [];

  if (!project) return null;

  if (selectedClips.length === 0) {
    return (
      <aside className="flex w-[308px] shrink-0 flex-col border-l border-line bg-panel/85">
        <ProjectInspector />
      </aside>
    );
  }

  if (selectedClips.length > 1) {
    return (
      <aside className="flex w-[308px] shrink-0 flex-col border-l border-line bg-panel/85">
        <MultiSelectionInspector clips={selectedClips} />
      </aside>
    );
  }

  const clip = selectedClips[0];
  const track = project.tracks.find((t) => t.id === clip.trackId) ?? null;
  const locked = !!track?.locked;
  const media = clip.mediaId ? project.media.find((m) => m.id === clip.mediaId) ?? null : null;
  const isVisual = clip.kind === 'video' || clip.kind === 'image' || clip.kind === 'text';
  const hasAudio = clip.kind === 'audio' || (clip.kind === 'video' && (media?.hasAudio ?? true));
  const isMediaVisual = clip.kind === 'video' || clip.kind === 'image';
  const isShape = clip.kind === 'text' && !!clip.shapeData;
  const isText = clip.kind === 'text' && !!clip.textData;

  const localTime = clamp(time - clip.start, 0, clip.duration);
  const hasKfAtNow = (prop: keyof NonNullable<Clip['keyframes']>) =>
    (clip.keyframes?.[prop] ?? []).some((k) => Math.abs(k.time - localTime) < 0.05);
  const totalKeyframes = Object.values(clip.keyframes ?? {}).reduce((s, arr) => s + (arr?.length ?? 0), 0);

  const KfButton = ({
    prop,
    value,
    title,
  }: {
    prop: keyof NonNullable<Clip['keyframes']>;
    value: number;
    title: string;
  }) => {
    const active = hasKfAtNow(prop);
    const count = clip.keyframes?.[prop]?.length ?? 0;
    return (
      <button
        type="button"
        title={active ? `Remove ${title} keyframe` : `Add ${title} keyframe at playhead (${count} total)`}
        className={`inline-flex h-5 w-5 items-center justify-center rounded text-[11px] transition-colors ${
          active
            ? 'bg-accent/20 text-accent'
            : count > 0
            ? 'text-accent2 hover:bg-hover'
            : 'text-faint hover:bg-hover hover:text-ink'
        }`}
        onClick={() => toggleKeyframe(clip.id, prop, value, localTime)}
      >
        ◆
      </button>
    );
  };

  const patchTransform = (patch: Partial<Clip['transform']>, label = 'Transform clip') => {
    updateClip(clip.id, { transform: { ...clip.transform, ...patch } }, label);
  };

  const patchCrop = (patch: Partial<Clip['crop']>, label = 'Crop clip') => {
    updateClip(clip.id, { crop: { ...clip.crop, ...patch } }, label);
  };

  const patchColor = (patch: Partial<Clip['color']>, label = 'Adjust color') => {
    updateClip(clip.id, { color: { ...clip.color, ...patch } }, label);
  };

  const patchText = (patch: Partial<NonNullable<Clip['textData']>>, label = 'Edit text') => {
    if (!clip.textData) return;
    updateClip(clip.id, { textData: { ...clip.textData, ...patch } }, label);
  };

  const patchShape = (patch: Partial<NonNullable<Clip['shapeData']>>, label = 'Edit shape') => {
    if (!clip.shapeData) return;
    updateClip(clip.id, { shapeData: { ...clip.shapeData, ...patch } }, label);
  };

  const addEffect = (type: EffectType) => {
    const def = EFFECT_DEFS.find((d) => d.type === type);
    const next = [
      ...clip.effects,
      { id: newId(), type, intensity: def?.defaultIntensity ?? 50, enabled: true },
    ];
    updateClip(clip.id, { effects: next }, 'Add effect');
  };

  return (
    <aside className="flex w-[308px] shrink-0 flex-col border-l border-line bg-panel/85">
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="chip chip-accent uppercase text-[9.5px]">
            {isShape ? 'shape' : clip.kind}
          </span>
          <input
            type="text"
            className="input h-6 min-w-0 flex-1 text-[12px] font-medium"
            value={clip.name}
            onChange={(e) => updateClip(clip.id, { name: e.target.value }, 'Rename clip')}
          />
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            className={`icon-btn h-6 w-6 ${clip.muted ? 'is-active' : ''}`}
            title={clip.muted ? 'Unmute / Show' : 'Mute / Hide'}
            onClick={() => updateClip(clip.id, { muted: !clip.muted }, 'Toggle clip mute')}
          >
            {clip.muted ? <EyeOff size={13} /> : <Eye size={13} />}
          </button>
          <button
            type="button"
            className="icon-btn h-6 w-6"
            title="Duplicate"
            onClick={duplicateSelection}
          >
            <Copy size={13} />
          </button>
          <button
            type="button"
            className="icon-btn is-danger h-6 w-6"
            title="Delete"
            onClick={() => deleteSelection(false)}
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto scroll-thin p-3 space-y-1">
        <Section title="Timing & Speed">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Start">
              <NumField
                value={clip.start}
                min={0}
                step={0.1}
                unit="s"
                disabled={locked}
                onChange={(v) => updateClip(clip.id, { start: Math.max(0, v) }, 'Move clip')}
              />
            </Field>
            <Field label="Duration">
              <NumField
                value={clip.duration}
                min={0.1}
                max={3600}
                step={0.1}
                unit="s"
                disabled={locked}
                onChange={(v) => updateClip(clip.id, { duration: Math.max(0.1, v) }, 'Resize clip')}
              />
            </Field>
          </div>

          {(clip.kind === 'video' || clip.kind === 'audio') && (
            <div className="grid grid-cols-2 gap-2">
              <Field label="In Point">
                <NumField
                  value={clip.inPoint}
                  min={0}
                  step={0.1}
                  unit="s"
                  disabled={locked}
                  onChange={(v) => updateClip(clip.id, { inPoint: Math.max(0, v) }, 'Trim clip')}
                />
              </Field>
              <Field label="Speed">
                <NumField
                  value={clip.speed}
                  min={0.25}
                  max={4}
                  step={0.05}
                  unit="x"
                  disabled={locked}
                  onChange={(v) => updateClip(clip.id, { speed: clamp(v, 0.25, 4) }, 'Change speed')}
                />
              </Field>
            </div>
          )}

          {isVisual && (
            <div className="flex items-end gap-1.5">
              <div className="flex-1">
                <Slider
                  label="Opacity"
                  value={Math.round(clip.opacity * 100)}
                  min={0}
                  max={100}
                  unit="%"
                  onStart={() => beginTx('Change opacity')}
                  onEnd={endTx}
                  onChange={(v) => updateClip(clip.id, { opacity: clamp(v / 100, 0, 1) })}
                />
              </div>
              <div className="mb-2">
                <KfButton prop="opacity" value={clip.opacity} title="opacity" />
              </div>
            </div>
          )}

          {clip.kind === 'video' && (
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                className="btn btn-soft text-[11px]"
                disabled={!!busyLabel || locked}
                onClick={() => void reverseClip(clip.id)}
              >
                <RotateCcw size={12} />
                Reverse
              </button>
              <button
                type="button"
                className="btn btn-soft text-[11px]"
                disabled={!!busyLabel || locked}
                onClick={() => void freezeFrameClip(clip.id)}
              >
                <Snowflake size={12} />
                Freeze Frame
              </button>
            </div>
          )}
        </Section>

        {isText && clip.textData && (
          <Section title="Text & Typography" icon={<Type size={12} />}>
            <Field label="Content">
              <textarea
                className="input min-h-[68px] resize-y"
                value={clip.textData.text}
                onChange={(e) => patchText({ text: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Font">
                <select
                  className="input"
                  value={clip.textData.fontFamily}
                  onChange={(e) => patchText({ fontFamily: e.target.value })}
                >
                  {TEXT_FONT_FAMILIES.map((f) => (
                    <option key={f} value={f}>
                      {f.split(',')[0]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Weight">
                <select
                  className="input"
                  value={clip.textData.fontWeight}
                  onChange={(e) => patchText({ fontWeight: Number(e.target.value) })}
                >
                  {TEXT_FONT_WEIGHTS.map((w) => (
                    <option key={w.value} value={w.value}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Size">
                <NumField
                  value={clip.textData.fontSize}
                  min={10}
                  max={260}
                  unit="px"
                  onChange={(fontSize) => patchText({ fontSize })}
                />
              </Field>
              <Field label="Align">
                <div className="seg w-full justify-between">
                  {(['left', 'center', 'right'] as const).map((align) => {
                    const Icon =
                      align === 'left' ? AlignLeft : align === 'center' ? AlignCenter : AlignRight;
                    return (
                      <button
                        key={align}
                        type="button"
                        className={`seg-item flex-1 ${clip.textData?.align === align ? 'is-active' : ''}`}
                        onClick={() => patchText({ align })}
                      >
                        <Icon size={13} />
                      </button>
                    );
                  })}
                </div>
              </Field>
            </div>
            <Field label="Text Color">
              <ColorField
                value={clip.textData.color}
                onChange={(color) => patchText({ color })}
              />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Line Height">
                <NumField
                  value={clip.textData.lineHeight}
                  min={0.7}
                  max={3}
                  step={0.05}
                  onChange={(lineHeight) => patchText({ lineHeight })}
                />
              </Field>
              <Field label="Tracking">
                <NumField
                  value={clip.textData.letterSpacing}
                  min={-10}
                  max={40}
                  step={0.5}
                  unit="px"
                  onChange={(letterSpacing) => patchText({ letterSpacing })}
                />
              </Field>
            </div>
            <Toggle
              label="Italic"
              checked={clip.textData.italic}
              onChange={(italic) => patchText({ italic })}
            />
            <Toggle
              label="Uppercase"
              checked={clip.textData.uppercase}
              onChange={(uppercase) => patchText({ uppercase })}
            />
            <Toggle
              label="Background Box"
              checked={clip.textData.background.enabled}
              onChange={(enabled) =>
                patchText({ background: { ...clip.textData!.background, enabled } })
              }
            />
            {clip.textData.background.enabled && (
              <div className="space-y-2 rounded-lg border border-line bg-elev/50 p-2">
                <ColorField
                  value={clip.textData.background.color}
                  onChange={(color) =>
                    patchText({ background: { ...clip.textData!.background, color } })
                  }
                />
                <Slider
                  label="Bg Opacity"
                  value={Math.round(clip.textData.background.opacity * 100)}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) =>
                    patchText({ background: { ...clip.textData!.background, opacity: v / 100 } })
                  }
                />
              </div>
            )}
            <Toggle
              label="Outline"
              checked={clip.textData.outline.enabled}
              onChange={(enabled) =>
                patchText({ outline: { ...clip.textData!.outline, enabled } })
              }
            />
            {clip.textData.outline.enabled && (
              <div className="space-y-2 rounded-lg border border-line bg-elev/50 p-2">
                <ColorField
                  value={clip.textData.outline.color}
                  onChange={(color) =>
                    patchText({ outline: { ...clip.textData!.outline, color } })
                  }
                />
                <Slider
                  label="Width"
                  value={clip.textData.outline.width}
                  min={1}
                  max={24}
                  unit="px"
                  onChange={(width) =>
                    patchText({ outline: { ...clip.textData!.outline, width } })
                  }
                />
              </div>
            )}
            <Toggle
              label="Drop Shadow"
              checked={clip.textData.shadow.enabled}
              onChange={(enabled) =>
                patchText({ shadow: { ...clip.textData!.shadow, enabled } })
              }
            />
          </Section>
        )}

        {isShape && clip.shapeData && (
          <Section title="Shape & Sticker" icon={<Sparkles size={12} />}>
            {clip.shapeData.shape === 'emoji' ? (
              <Field label="Emoji">
                <input
                  type="text"
                  className="input"
                  value={clip.shapeData.emoji ?? ''}
                  onChange={(e) => patchShape({ emoji: e.target.value })}
                />
              </Field>
            ) : clip.shapeData.shape === 'badge' ? (
              <Field label="Badge Label">
                <input
                  type="text"
                  className="input"
                  value={clip.shapeData.label ?? ''}
                  onChange={(e) => patchShape({ label: e.target.value })}
                />
              </Field>
            ) : (
              <Field label="Shape">
                <select
                  className="input"
                  value={clip.shapeData.shape}
                  onChange={(e) => patchShape({ shape: e.target.value as ShapeType })}
                >
                  {SHAPE_DEFS.map((s) => (
                    <option key={s.shape} value={s.shape}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Fill Color">
              <ColorField
                value={clip.shapeData.fill}
                onChange={(fill) => patchShape({ fill })}
              />
              <SwatchRow
                swatches={SHAPE_PALETTE}
                value={clip.shapeData.fill}
                onSelect={(fill) => patchShape({ fill })}
              />
            </Field>
            <Field label="Stroke Color">
              <ColorField
                value={clip.shapeData.stroke}
                onChange={(stroke) => patchShape({ stroke })}
              />
            </Field>
            <Slider
              label="Stroke Width"
              value={clip.shapeData.strokeWidth}
              min={0}
              max={24}
              unit="px"
              onChange={(strokeWidth) => patchShape({ strokeWidth })}
            />
            {clip.shapeData.shape !== 'emoji' && clip.shapeData.shape !== 'badge' && (
              <Slider
                label="Corner Radius"
                value={clip.shapeData.cornerRadius}
                min={0}
                max={120}
                unit="px"
                onChange={(cornerRadius) => patchShape({ cornerRadius })}
              />
            )}
          </Section>
        )}

        {isVisual && (
          <Section title="Transform" icon={<SlidersHorizontal size={12} />} defaultOpen={false}>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Pos X">
                <div className="flex items-center gap-1">
                  <NumField
                    value={clip.transform.x}
                    min={-2000}
                    max={2000}
                    unit="px"
                    className="flex-1"
                    onChange={(x) => patchTransform({ x })}
                  />
                  <KfButton prop="x" value={clip.transform.x} title="Pos X" />
                </div>
              </Field>
              <Field label="Pos Y">
                <div className="flex items-center gap-1">
                  <NumField
                    value={clip.transform.y}
                    min={-2000}
                    max={2000}
                    unit="px"
                    className="flex-1"
                    onChange={(y) => patchTransform({ y })}
                  />
                  <KfButton prop="y" value={clip.transform.y} title="Pos Y" />
                </div>
              </Field>
            </div>
            <div className="flex items-end gap-1.5">
              <div className="flex-1">
                <Slider
                  label="Scale"
                  value={Math.round(clip.transform.scale * 100)}
                  min={10}
                  max={400}
                  unit="%"
                  onStart={() => beginTx('Scale clip')}
                  onEnd={endTx}
                  onChange={(v) => patchTransform({ scale: v / 100 })}
                />
              </div>
              <div className="mb-2">
                <KfButton prop="scale" value={clip.transform.scale} title="scale" />
              </div>
            </div>
            <div className="flex items-end gap-1.5">
              <div className="flex-1">
                <Slider
                  label="Rotation"
                  value={clip.transform.rotation}
                  min={-180}
                  max={180}
                  unit="°"
                  onStart={() => beginTx('Rotate clip')}
                  onEnd={endTx}
                  onChange={(rotation) => patchTransform({ rotation })}
                />
              </div>
              <div className="mb-2">
                <KfButton prop="rotation" value={clip.transform.rotation} title="rotation" />
              </div>
            </div>
            {totalKeyframes > 0 && (
              <div className="flex items-center justify-between rounded-lg border border-line bg-elev/60 px-2.5 py-1.5 text-[11px]">
                <span className="text-muted">{totalKeyframes} keyframe{totalKeyframes === 1 ? '' : 's'}</span>
                <button
                  type="button"
                  className="text-danger hover:underline"
                  onClick={() => clearKeyframes(clip.id)}
                >
                  Clear All
                </button>
              </div>
            )}
            <button
              type="button"
              className="btn btn-ghost w-full text-[11px]"
              onClick={() => patchTransform({ x: 0, y: 0, scale: 1, rotation: 0 }, 'Reset transform')}
            >
              <RotateCcw size={12} />
              Reset Transform
            </button>
          </Section>
        )}

        {isMediaVisual && (
          <Section title="Crop" defaultOpen={false}>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Top">
                <NumField
                  value={clip.crop.top}
                  min={0}
                  max={49}
                  unit="%"
                  onChange={(top) => patchCrop({ top })}
                />
              </Field>
              <Field label="Bottom">
                <NumField
                  value={clip.crop.bottom}
                  min={0}
                  max={49}
                  unit="%"
                  onChange={(bottom) => patchCrop({ bottom })}
                />
              </Field>
              <Field label="Left">
                <NumField
                  value={clip.crop.left}
                  min={0}
                  max={49}
                  unit="%"
                  onChange={(left) => patchCrop({ left })}
                />
              </Field>
              <Field label="Right">
                <NumField
                  value={clip.crop.right}
                  min={0}
                  max={49}
                  unit="%"
                  onChange={(right) => patchCrop({ right })}
                />
              </Field>
            </div>
            <button
              type="button"
              className="btn btn-ghost w-full text-[11px]"
              onClick={() => patchCrop({ top: 0, right: 0, bottom: 0, left: 0 }, 'Reset crop')}
            >
              <RotateCcw size={12} />
              Reset Crop
            </button>
          </Section>
        )}

        {isMediaVisual && (
          <Section title="Color & Tone" icon={<Palette size={12} />} defaultOpen={false}>
            {COLOR_SLIDERS.map((s) => (
              <Slider
                key={s.key}
                label={s.label}
                value={clip.color[s.key]}
                min={s.min}
                max={s.max}
                step={s.step}
                onStart={() => beginTx(`Adjust ${s.label.toLowerCase()}`)}
                onEnd={endTx}
                onChange={(v) => patchColor({ [s.key]: v })}
              />
            ))}
            <button
              type="button"
              className="btn btn-ghost w-full text-[11px]"
              onClick={() => patchColor({ ...COLOR_DEFAULTS }, 'Reset color')}
            >
              <RotateCcw size={12} />
              Reset Color
            </button>
          </Section>
        )}

        {isMediaVisual && (
          <Section title="Effects" icon={<Wand2 size={12} />} defaultOpen={false}>
            {clip.effects.length === 0 ? (
              <div className="text-[11px] text-faint">No effects applied.</div>
            ) : (
              <div className="space-y-2">
                {clip.effects.map((fx) => {
                  const def = EFFECT_DEFS.find((d) => d.type === fx.type);
                  return (
                    <div key={fx.id} className="rounded-lg border border-line bg-elev/60 p-2 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-2 text-[11.5px] font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={fx.enabled}
                            onChange={(e) =>
                              updateClip(
                                clip.id,
                                {
                                  effects: clip.effects.map((item) =>
                                    item.id === fx.id ? { ...item, enabled: e.target.checked } : item
                                  ),
                                },
                                'Toggle effect'
                              )
                            }
                          />
                          {def?.name ?? fx.type}
                        </label>
                        <button
                          type="button"
                          className="icon-btn is-danger h-5 w-5"
                          onClick={() =>
                            updateClip(
                              clip.id,
                              { effects: clip.effects.filter((item) => item.id !== fx.id) },
                              'Remove effect'
                            )
                          }
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                      <Slider
                        label="Intensity"
                        value={fx.intensity}
                        min={0}
                        max={100}
                        unit="%"
                        onChange={(intensity) =>
                          updateClip(clip.id, {
                            effects: clip.effects.map((item) =>
                              item.id === fx.id ? { ...item, intensity } : item
                            ),
                          })
                        }
                      />
                    </div>
                  );
                })}
              </div>
            )}
            <div className="pt-1">
              <select
                className="input"
                value=""
                onChange={(e) => {
                  if (e.target.value) addEffect(e.target.value as EffectType);
                }}
              >
                <option value="">+ Add Effect…</option>
                {EFFECT_DEFS.map((d) => (
                  <option key={d.type} value={d.type}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </Section>
        )}

        <Section title="Transitions" icon={<Film size={12} />} defaultOpen={false}>
          <div className="space-y-2">
            <Field label="Transition In">
              <select
                className="input"
                value={clip.transitionIn?.type ?? ''}
                onChange={(e) => {
                  const val = e.target.value as TransitionType | '';
                  updateClip(
                    clip.id,
                    {
                      transitionIn: val
                        ? { type: val, duration: clip.transitionIn?.duration ?? 0.5 }
                        : null,
                    },
                    'Set transition in'
                  );
                }}
              >
                <option value="">None</option>
                {TRANSITION_DEFS.map((t) => (
                  <option key={t.type} value={t.type}>
                    {t.name}
                  </option>
                ))}
              </select>
            </Field>
            {clip.transitionIn && (
              <NumField
                value={clip.transitionIn.duration}
                min={0.1}
                max={Math.max(0.2, clip.duration / 2)}
                step={0.1}
                unit="s"
                onChange={(duration) =>
                  updateClip(
                    clip.id,
                    { transitionIn: { ...clip.transitionIn!, duration } },
                    'Transition duration'
                  )
                }
              />
            )}

            <Field label="Transition Out">
              <select
                className="input"
                value={clip.transitionOut?.type ?? ''}
                onChange={(e) => {
                  const val = e.target.value as TransitionType | '';
                  updateClip(
                    clip.id,
                    {
                      transitionOut: val
                        ? { type: val, duration: clip.transitionOut?.duration ?? 0.5 }
                        : null,
                    },
                    'Set transition out'
                  );
                }}
              >
                <option value="">None</option>
                {TRANSITION_DEFS.map((t) => (
                  <option key={t.type} value={t.type}>
                    {t.name}
                  </option>
                ))}
              </select>
            </Field>
            {clip.transitionOut && (
              <NumField
                value={clip.transitionOut.duration}
                min={0.1}
                max={Math.max(0.2, clip.duration / 2)}
                step={0.1}
                unit="s"
                onChange={(duration) =>
                  updateClip(
                    clip.id,
                    { transitionOut: { ...clip.transitionOut!, duration } },
                    'Transition duration'
                  )
                }
              />
            )}
          </div>
        </Section>

        {hasAudio && (
          <Section title="Audio" icon={<Volume2 size={12} />} defaultOpen={clip.kind === 'audio'}>
            <div className="flex items-end gap-1.5">
              <div className="flex-1">
                <Slider
                  label="Volume"
                  value={Math.round(clip.volume * 100)}
                  min={0}
                  max={200}
                  unit="%"
                  onStart={() => beginTx('Change volume')}
                  onEnd={endTx}
                  onChange={(v) => updateClip(clip.id, { volume: v / 100 })}
                />
              </div>
              <div className="mb-2">
                <KfButton prop="volume" value={clip.volume} title="volume" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Fade In">
                <NumField
                  value={clip.fadeIn}
                  min={0}
                  max={clip.duration}
                  step={0.1}
                  unit="s"
                  onChange={(fadeIn) => updateClip(clip.id, { fadeIn }, 'Fade in')}
                />
              </Field>
              <Field label="Fade Out">
                <NumField
                  value={clip.fadeOut}
                  min={0}
                  max={clip.duration}
                  step={0.1}
                  unit="s"
                  onChange={(fadeOut) => updateClip(clip.id, { fadeOut }, 'Fade out')}
                />
              </Field>
            </div>
            {clip.kind === 'video' && (
              <button
                type="button"
                className="btn btn-soft w-full text-[11px]"
                onClick={() => detachAudio(clip.id)}
              >
                <AudioLines size={12} />
                Detach Audio Track
              </button>
            )}
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                className="btn btn-soft text-[11px]"
                disabled={!!busyLabel || locked}
                title="High-pass, noise reduction, compression & loudness"
                onClick={() => void enhanceClipAudio(clip.id)}
              >
                <Sparkles size={12} />
                Voice Enhance
              </button>
              <button
                type="button"
                className="btn btn-soft text-[11px]"
                disabled={!!busyLabel || locked}
                title="Normalize loudness to -14 LUFS"
                onClick={() => void normalizeClipAudio(clip.id)}
              >
                <Volume2 size={12} />
                Normalize
              </button>
            </div>
          </Section>
        )}
      </div>
    </aside>
  );
}
