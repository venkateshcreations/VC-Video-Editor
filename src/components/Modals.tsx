import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FolderOpen,
  HardDrive,
  Keyboard,
  Link2,
  LoaderCircle,
  Mic,
  Monitor,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AudioCodec,
  ExportCodec,
  ExportFormat,
  ExportFps,
  ExportQuality,
  ExportResolution,
  HardwarePref,
} from '../types';
import {
  AUDIO_BITRATE_OPTIONS,
  AUDIO_CODEC_OPTIONS,
  AUTOSAVE_OPTIONS,
  CODEC_OPTIONS,
  DEFAULT_SHORTCUTS,
  EXPORT_PRESETS,
  FORMAT_OPTIONS,
  FPS_OPTIONS,
  HARDWARE_LABELS,
  NEW_PROJECT_PRESETS,
  PRESET_OPTIONS,
  PROJECT_FPS_OPTIONS,
  QUALITY_OPTIONS,
  RESOLUTION_OPTIONS,
  SHORTCUT_ACTIONS,
  UI_SCALE_OPTIONS,
  hardwareMatches,
} from '../constants';
import { isTauri, openPath, pickFolder, revealPath, saveRecordedMedia } from '../lib/tauri';
import {
  calcExportDimensions,
  calcExportFps,
  comboFromEvent,
  estimateExportSizeMB,
  formatBytes,
  formatClock,
  formatCombo,
  formatSeconds,
  projectDuration,
} from '../lib/utils';
import { useEditor } from '../store/useEditor';
import { Field, NumField, Toggle } from './inputs';

function ModalFrame({
  title,
  subtitle,
  icon,
  widthClass = 'max-w-[560px]',
  onClose,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  widthClass?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div
      className="modal-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`modal-card w-full ${widthClass}`} role="dialog" aria-modal="true">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {icon && (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <div className="font-display text-[15px] font-semibold tracking-tight truncate">{title}</div>
              {subtitle && <div className="text-[11px] text-muted truncate">{subtitle}</div>}
            </div>
          </div>
          <button type="button" className="icon-btn" aria-label="Close modal" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto scroll-thin p-5">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-line bg-elev/50 px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

function NewProjectModal() {
  const settings = useEditor((s) => s.settings);
  const newProject = useEditor((s) => s.newProject);
  const setModal = useEditor((s) => s.setModal);

  const initial = settings.lastNewProject ?? { width: 1920, height: 1080, fps: 30 };
  const [name, setName] = useState('Untitled Project');
  const [width, setWidth] = useState(initial.width);
  const [height, setHeight] = useState(initial.height);
  const [fps, setFps] = useState(initial.fps);

  const submit = () => {
    const cleanName = name.trim() || 'Untitled Project';
    newProject(cleanName, width, height, fps);
    setModal(null);
  };

  return (
    <ModalFrame
      title="New Project"
      subtitle="Choose canvas dimensions and frame rate"
      icon={<Sparkles size={16} />}
      widthClass="max-w-[540px]"
      onClose={() => setModal(null)}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={submit}>
            Create Project
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Project Name">
          <input
            type="text"
            className="input h-8"
            value={name}
            autoFocus
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
            }}
          />
        </Field>

        <div>
          <div className="label mb-1.5">Format Presets</div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {NEW_PROJECT_PRESETS.map((preset) => {
              const active = width === preset.width && height === preset.height;
              return (
                <button
                  key={preset.name}
                  type="button"
                  className={`rounded-xl border p-2.5 text-left transition-colors ${
                    active
                      ? 'border-accent/60 bg-accent/15 text-ink'
                      : 'border-line bg-elev/60 text-muted hover:border-line2 hover:text-ink'
                  }`}
                  onClick={() => {
                    setWidth(preset.width);
                    setHeight(preset.height);
                  }}
                >
                  <div className="text-[12px] font-semibold">{preset.name}</div>
                  <div className="mt-0.5 text-[10.5px] text-faint">
                    {preset.width}x{preset.height} · {preset.blurb}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Field label="Width">
            <NumField
              value={width}
              min={160}
              max={7680}
              step={2}
              unit="px"
              onChange={(v) => setWidth(Math.max(160, Math.round(v / 2) * 2))}
            />
          </Field>
          <Field label="Height">
            <NumField
              value={height}
              min={160}
              max={4320}
              step={2}
              unit="px"
              onChange={(v) => setHeight(Math.max(160, Math.round(v / 2) * 2))}
            />
          </Field>
          <Field label="Frame Rate">
            <select className="input" value={fps} onChange={(e) => setFps(Number(e.target.value))}>
              {PROJECT_FPS_OPTIONS.map((f) => (
                <option key={f} value={f}>
                  {f} fps
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>
    </ModalFrame>
  );
}

function ExportModal() {
  const project = useEditor((s) => s.project);
  const hardwareEncoders = useEditor((s) => s.hardwareEncoders);
  const exporting = useEditor((s) => s.exporting);
  const exportProgress = useEditor((s) => s.exportProgress);
  const exportDone = useEditor((s) => s.exportDone);
  const setExportSettings = useEditor((s) => s.setExportSettings);
  const startExport = useEditor((s) => s.startExport);
  const cancelCurrentExport = useEditor((s) => s.cancelCurrentExport);
  const dismissExportDone = useEditor((s) => s.dismissExportDone);
  const setModal = useEditor((s) => s.setModal);
  const selection = useEditor((s) => s.selection);

  const dur = project ? projectDuration(project) : 0;
  const [rangeMode, setRangeMode] = useState<'full' | 'custom'>('full');
  const [rangeStart, setRangeStart] = useState(0);
  const [rangeEnd, setRangeEnd] = useState(() => Math.max(0.5, dur));

  if (!project) return null;

  const es = project.exportSettings;
  const effectiveDur =
    rangeMode === 'custom' ? Math.max(0, Math.min(dur, rangeEnd) - Math.max(0, rangeStart)) : dur;
  const dims = calcExportDimensions(project, es.resolution);
  const fps = calcExportFps(project, es.fps);
  const estMb = estimateExportSizeMB(project, es, effectiveDur, es.crf);
  const codecList = CODEC_OPTIONS[es.format] ?? CODEC_OPTIONS.mp4;
  const audioCodecs =
    es.format === 'webm'
      ? [{ value: 'opus' as AudioCodec, label: 'Opus' }]
      : AUDIO_CODEC_OPTIONS[es.format] ?? AUDIO_CODEC_OPTIONS.mp4;

  const close = () => {
    if (exporting) return;
    dismissExportDone();
    setModal(null);
  };

  return (
    <ModalFrame
      title="Export Video"
      subtitle={`${dims.width}x${dims.height} · ${fps} fps · ${formatClock(effectiveDur)}`}
      icon={<Download size={16} />}
      widthClass="max-w-[600px]"
      onClose={close}
      footer={
        exporting ? (
          <button type="button" className="btn btn-danger" onClick={() => void cancelCurrentExport()}>
            Cancel Export
          </button>
        ) : exportDone ? (
          <>
            {exportDone.success && exportDone.outputPath && (
              <>
                <button
                  type="button"
                  className="btn btn-soft"
                  onClick={() => void revealPath(exportDone.outputPath)}
                >
                  <FolderOpen size={13} />
                  Reveal in Folder
                </button>
                <button
                  type="button"
                  className="btn btn-soft"
                  onClick={() => void openPath(exportDone.outputPath)}
                >
                  Open Video
                </button>
              </>
            )}
            <button type="button" className="btn btn-primary" onClick={close}>
              Done
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-ghost" onClick={close}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={effectiveDur <= 0.05}
              onClick={() =>
                void startExport(
                  rangeMode === 'custom' ? { start: rangeStart, end: rangeEnd } : undefined
                )
              }
            >
              <Download size={14} />
              Export {es.format.toUpperCase()}
            </button>
          </>
        )
      }
    >
      {exporting ? (
        <div className="space-y-4 py-4">
          <div className="flex items-center justify-between text-[12px]">
            <span className="flex items-center gap-2 font-medium">
              <LoaderCircle size={15} className="animate-spin text-accent" />
              Rendering with {exportProgress?.encoder || 'FFmpeg'}…
            </span>
            <span className="font-mono font-semibold text-accent">
              {Math.round(exportProgress?.percent ?? 0)}%
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-elev">
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{
                width: `${Math.min(100, Math.max(2, exportProgress?.percent ?? 0))}%`,
                background: 'linear-gradient(90deg, rgb(var(--c-accent)), rgb(var(--c-accent2)))',
              }}
            />
          </div>
          <div className="grid grid-cols-3 gap-2 text-[11px] text-muted">
            <div className="rounded-lg border border-line bg-elev/60 p-2.5">
              <div className="text-faint">Time</div>
              <div className="mt-0.5 font-mono text-ink">
                {formatClock(exportProgress?.timeSec ?? 0)} / {formatClock(exportProgress?.totalSec ?? dur)}
              </div>
            </div>
            <div className="rounded-lg border border-line bg-elev/60 p-2.5">
              <div className="text-faint">Speed</div>
              <div className="mt-0.5 font-mono text-ink">
                {(exportProgress?.speed ?? 0).toFixed(2)}x ({Math.round(exportProgress?.fps ?? 0)} fps)
              </div>
            </div>
            <div className="rounded-lg border border-line bg-elev/60 p-2.5">
              <div className="text-faint">ETA</div>
              <div className="mt-0.5 font-mono text-ink">
                {exportProgress?.etaSec != null ? formatSeconds(exportProgress.etaSec) : 'Calculating…'}
              </div>
            </div>
          </div>
        </div>
      ) : exportDone ? (
        <div className="space-y-4 py-2">
          <div
            className={`flex items-start gap-3 rounded-xl border p-4 ${
              exportDone.success
                ? 'border-ok/40 bg-ok/10'
                : exportDone.cancelled
                ? 'border-warn/40 bg-warn/10'
                : 'border-danger/40 bg-danger/10'
            }`}
          >
            {exportDone.success ? (
              <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-ok" />
            ) : (
              <AlertTriangle
                size={20}
                className={`mt-0.5 shrink-0 ${exportDone.cancelled ? 'text-warn' : 'text-danger'}`}
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold">
                {exportDone.success
                  ? 'Export complete'
                  : exportDone.cancelled
                  ? 'Export cancelled'
                  : 'Export failed'}
              </div>
              {exportDone.outputPath && (
                <div className="mt-1 break-all font-mono text-[11px] text-muted">
                  {exportDone.outputPath}
                </div>
              )}
              {exportDone.error && (
                <div className="mt-1.5 text-[11.5px] text-danger">{exportDone.error}</div>
              )}
            </div>
          </div>
          {exportDone.success && (
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div className="rounded-lg border border-line bg-elev/60 p-2.5">
                <div className="text-faint">File Size</div>
                <div className="mt-0.5 font-mono font-semibold">{formatBytes(exportDone.fileSize)}</div>
              </div>
              <div className="rounded-lg border border-line bg-elev/60 p-2.5">
                <div className="text-faint">Elapsed</div>
                <div className="mt-0.5 font-mono font-semibold">
                  {formatSeconds(exportDone.elapsedMs / 1000)}
                </div>
              </div>
              <div className="rounded-lg border border-line bg-elev/60 p-2.5">
                <div className="text-faint">Encoder</div>
                <div className="mt-0.5 font-mono font-semibold">{exportDone.encoder}</div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <div className="label mb-1.5">Quick Presets</div>
            <div className="flex flex-wrap gap-1.5">
              {EXPORT_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="btn btn-soft h-7 text-[11px]"
                  onClick={() => setExportSettings(p.patch)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <Field label="Output File Name">
            <input
              type="text"
              className="input h-8"
              value={es.fileName}
              onChange={(e) => setExportSettings({ fileName: e.target.value })}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Container Format">
              <select
                className="input"
                value={es.format}
                onChange={(e) => setExportSettings({ format: e.target.value as ExportFormat })}
              >
                {FORMAT_OPTIONS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label} — {f.blurb}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Video Codec">
              <select
                className="input"
                value={es.codec}
                onChange={(e) => setExportSettings({ codec: e.target.value as ExportCodec })}
              >
                {codecList.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label} — {c.blurb}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Resolution">
              <select
                className="input"
                value={es.resolution}
                onChange={(e) => setExportSettings({ resolution: e.target.value as ExportResolution })}
              >
                {RESOLUTION_OPTIONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Frame Rate">
              <select
                className="input"
                value={es.fps}
                onChange={(e) => setExportSettings({ fps: e.target.value as ExportFps })}
              >
                {FPS_OPTIONS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Quality Preset">
              <select
                className="input"
                value={es.quality}
                onChange={(e) => {
                  const q = e.target.value as ExportQuality;
                  const def = QUALITY_OPTIONS.find((o) => o.value === q);
                  setExportSettings({ quality: q, crf: def?.crf ?? es.crf });
                }}
              >
                {QUALITY_OPTIONS.map((q) => (
                  <option key={q.value} value={q.value}>
                    {q.label} — {q.blurb}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Hardware Acceleration">
              <select
                className="input"
                value={es.hardware}
                onChange={(e) => setExportSettings({ hardware: e.target.value as HardwarePref })}
              >
                {(Object.keys(HARDWARE_LABELS) as HardwarePref[]).map((hw) => {
                  const supported =
                    hw === 'auto' || hw === 'none' || hardwareMatches(hw, hardwareEncoders);
                  return (
                    <option key={hw} value={hw} disabled={!supported}>
                      {HARDWARE_LABELS[hw]}
                      {!supported ? ' (unavailable)' : ''}
                    </option>
                  );
                })}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Field label="Encoder Speed">
              <select
                className="input"
                value={es.preset}
                onChange={(e) => setExportSettings({ preset: e.target.value })}
              >
                {PRESET_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Audio Codec">
              <select
                className="input"
                value={es.audioCodec}
                onChange={(e) => setExportSettings({ audioCodec: e.target.value as AudioCodec })}
              >
                {audioCodecs.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Audio Bitrate">
              <select
                className="input"
                value={es.audioBitrateKbps}
                onChange={(e) => setExportSettings({ audioBitrateKbps: Number(e.target.value) })}
              >
                {AUDIO_BITRATE_OPTIONS.map((b) => (
                  <option key={b} value={b}>
                    {b} kbps
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="rounded-xl border border-line bg-elev/40 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted">Export Range</span>
              <div className="seg">
                <button
                  type="button"
                  className={`seg-item ${rangeMode === 'full' ? 'is-active' : ''}`}
                  onClick={() => setRangeMode('full')}
                >
                  Entire Timeline
                </button>
                <button
                  type="button"
                  className={`seg-item ${rangeMode === 'custom' ? 'is-active' : ''}`}
                  onClick={() => {
                    setRangeMode('custom');
                    if (rangeEnd <= rangeStart) {
                      setRangeStart(0);
                      setRangeEnd(Math.max(0.5, dur));
                    }
                  }}
                >
                  Custom Range
                </button>
              </div>
            </div>
            {rangeMode === 'custom' && (
              <div className="flex items-end gap-2">
                <Field label="In (s)">
                  <NumField
                    value={rangeStart}
                    min={0}
                    max={Math.max(0, dur - 0.1)}
                    step={0.1}
                    unit="s"
                    onChange={(v) => setRangeStart(Math.min(v, Math.max(0, rangeEnd - 0.1)))}
                  />
                </Field>
                <Field label="Out (s)">
                  <NumField
                    value={rangeEnd}
                    min={Math.min(dur, rangeStart + 0.1)}
                    max={Math.max(0.5, dur)}
                    step={0.1}
                    unit="s"
                    onChange={(v) => setRangeEnd(Math.max(v, rangeStart + 0.1))}
                  />
                </Field>
                {selection.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-soft mb-2 h-7 text-[11px]"
                    onClick={() => {
                      const sel = project.clips.filter((c) => selection.includes(c.id));
                      if (!sel.length) return;
                      setRangeStart(Math.min(...sel.map((c) => c.start)));
                      setRangeEnd(Math.max(...sel.map((c) => c.start + c.duration)));
                    }}
                  >
                    Use Selection
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-line bg-elev/60 px-3.5 py-2.5 text-[11.5px]">
            <span className="text-muted">Estimated Output</span>
            <span className="font-mono font-semibold text-ink">
              {dims.width}x{dims.height} · {fps} fps · ~{estMb.toFixed(1)} MB
            </span>
          </div>
        </div>
      )}
    </ModalFrame>
  );
}

function SettingsModal({ initialTab = 'general' }: { initialTab?: string }) {
  const settings = useEditor((s) => s.settings);
  const appInfo = useEditor((s) => s.appInfo);
  const cache = useEditor((s) => s.cache);
  const hardwareEncoders = useEditor((s) => s.hardwareEncoders);
  const updateSettings = useEditor((s) => s.updateSettings);
  const resetSettings = useEditor((s) => s.resetSettings);
  const refreshCache = useEditor((s) => s.refreshCache);
  const clearAppCache = useEditor((s) => s.clearAppCache);
  const setModal = useEditor((s) => s.setModal);

  const [tab, setTab] = useState(initialTab);
  const [capturingId, setCapturingId] = useState<string | null>(null);

  useEffect(() => {
    void refreshCache();
  }, [refreshCache]);

  useEffect(() => {
    if (!capturingId) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setCapturingId(null);
        return;
      }
      const combo = comboFromEvent(e);
      if (!combo) return;
      void updateSettings({ shortcuts: { ...settings.shortcuts, [capturingId]: combo } });
      setCapturingId(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [capturingId, settings.shortcuts, updateSettings]);

  const tabs = [
    { id: 'general', label: 'General', icon: Settings },
    { id: 'performance', label: 'Performance', icon: SlidersHorizontal },
    { id: 'shortcuts', label: 'Shortcuts', icon: Keyboard },
    { id: 'storage', label: 'Storage & About', icon: HardDrive },
  ];

  return (
    <ModalFrame
      title="Settings"
      subtitle="Preferences, performance, shortcuts, and local storage"
      icon={<Settings size={16} />}
      widthClass="max-w-[660px]"
      onClose={() => setModal(null)}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={() => void resetSettings()}>
            Reset Defaults
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setModal(null)}>
            Done
          </button>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap gap-1 border-b border-line pb-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              className={`btn ${tab === t.id ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setTab(t.id)}
            >
              <Icon size={13} />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'general' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Theme">
              <select
                className="input"
                value={settings.theme}
                onChange={(e) => void updateSettings({ theme: e.target.value as 'dark' | 'light' })}
              >
                <option value="dark">Dark Studio</option>
                <option value="light">Light Studio</option>
              </select>
            </Field>
            <Field label="UI Scale">
              <select
                className="input"
                value={settings.uiScale}
                onChange={(e) => void updateSettings({ uiScale: Number(e.target.value) })}
              >
                {UI_SCALE_OPTIONS.map((scale) => (
                  <option key={scale} value={scale}>
                    {Math.round(scale * 100)}%
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Autosave Interval">
            <select
              className="input"
              value={settings.autosaveIntervalSec}
              onChange={(e) => void updateSettings({ autosaveIntervalSec: Number(e.target.value) })}
            >
              {AUTOSAVE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Default Project Folder">
            <div className="flex gap-2">
              <input
                type="text"
                className="input flex-1"
                value={settings.defaultProjectDir}
                placeholder="Ask on save"
                onChange={(e) => void updateSettings({ defaultProjectDir: e.target.value })}
              />
              <button
                type="button"
                className="btn btn-soft"
                onClick={async () => {
                  const dir = await pickFolder('Default Project Folder');
                  if (dir) void updateSettings({ defaultProjectDir: dir });
                }}
              >
                Browse
              </button>
            </div>
          </Field>

          <Field label="Default Export Folder">
            <div className="flex gap-2">
              <input
                type="text"
                className="input flex-1"
                value={settings.defaultExportDir}
                placeholder="Ask on export"
                onChange={(e) => void updateSettings({ defaultExportDir: e.target.value })}
              />
              <button
                type="button"
                className="btn btn-soft"
                onClick={async () => {
                  const dir = await pickFolder('Default Export Folder');
                  if (dir) void updateSettings({ defaultExportDir: dir });
                }}
              >
                Browse
              </button>
            </div>
          </Field>

          <Toggle
            label="Confirm before deleting clips"
            checked={settings.confirmDelete}
            onChange={(confirmDelete) => void updateSettings({ confirmDelete })}
          />
          <Toggle
            label="Reveal exported video in Explorer"
            checked={settings.revealAfterExport}
            onChange={(revealAfterExport) => void updateSettings({ revealAfterExport })}
          />
        </div>
      )}

      {tab === 'performance' && (
        <div className="space-y-3">
          <Field label="Preview Quality">
            <select
              className="input"
              value={settings.previewQuality}
              onChange={(e) =>
                void updateSettings({
                  previewQuality: e.target.value as 'auto' | 'full' | 'proxy',
                })
              }
            >
              <option value="auto">Auto (Use proxies when available)</option>
              <option value="full">Full Resolution</option>
              <option value="proxy">Prefer Proxy</option>
            </select>
          </Field>

          <Field label="Proxy Generation Mode">
            <select
              className="input"
              value={settings.proxyMode}
              onChange={(e) =>
                void updateSettings({ proxyMode: e.target.value as 'auto' | 'always' | 'off' })
              }
            >
              <option value="auto">Auto (High-res or non-web-playable media)</option>
              <option value="always">Always generate proxies on import</option>
              <option value="off">Off (Manual proxy generation only)</option>
            </select>
          </Field>

          <Toggle
            label="Enable hardware-accelerated encoding when available"
            checked={settings.hardwareEncoding}
            onChange={(hardwareEncoding) => void updateSettings({ hardwareEncoding })}
          />

          <div className="rounded-xl border border-line bg-elev/60 p-3 text-[11.5px]">
            <div className="font-semibold text-ink">Detected Hardware Encoders</div>
            <div className="mt-1 text-muted">
              {hardwareEncoders.length ? hardwareEncoders.join(', ') : 'Software encoding only (libx264 / libx265)'}
            </div>
          </div>
        </div>
      )}

      {tab === 'shortcuts' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] text-muted">
              Click a shortcut to rebind. Press Escape to cancel.
            </span>
            <button
              type="button"
              className="btn btn-soft text-[11px]"
              onClick={() => void updateSettings({ shortcuts: { ...DEFAULT_SHORTCUTS } })}
            >
              Reset Shortcuts
            </button>
          </div>
          <div className="divide-y divide-line rounded-xl border border-line bg-elev/40">
            {SHORTCUT_ACTIONS.map((action) => {
              const combo = settings.shortcuts[action.id] || action.defaultCombo;
              const active = capturingId === action.id;
              return (
                <div
                  key={action.id}
                  className="flex items-center justify-between px-3 py-2 text-[12px]"
                >
                  <div>
                    <span className="font-medium text-ink">{action.label}</span>
                    <span className="ml-2 text-[10.5px] text-faint">{action.group}</span>
                  </div>
                  <button
                    type="button"
                    className={`btn h-6 px-2 font-mono text-[11px] ${
                      active ? 'btn-primary' : 'btn-soft'
                    }`}
                    onClick={() => setCapturingId(action.id)}
                  >
                    {active ? 'Press keys…' : formatCombo(combo)}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'storage' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-line bg-elev/60 p-3.5 space-y-2 text-[11.5px]">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-ink">Local Cache & Scratch</span>
              <button
                type="button"
                className="btn btn-danger h-6 text-[11px]"
                onClick={() => void clearAppCache()}
              >
                <Trash2 size={12} />
                Clear Cache
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-muted">
              <div>Thumbnails: {formatBytes(cache?.thumbsBytes ?? 0)}</div>
              <div>Waveforms: {formatBytes(cache?.waveformsBytes ?? 0)}</div>
              <div>Proxies: {formatBytes(cache?.proxiesBytes ?? 0)}</div>
              <div>Autosaves: {formatBytes(cache?.autosavesBytes ?? 0)}</div>
              <div className="col-span-2 font-medium text-ink">
                Total Cache: {formatBytes(cache?.cacheBytes ?? 0)}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-elev/60 p-3.5 space-y-1.5 text-[11.5px] text-muted">
            <div className="font-semibold text-ink">
              {appInfo ? `${appInfo.appName} v${appInfo.appVersion}` : 'VC-Video Editor'}
            </div>
            <div>
              Created by <span className="font-medium text-ink">Venkatesh Ammireddy</span> (Creative UX Director · AI-Native UX Architect · Design Director)
            </div>
            <div>
              Portfolio:{' '}
              <a
                href="https://venkateshcreations.github.io/portfolio/"
                target="_blank"
                rel="noreferrer"
                className="text-accent hover:underline"
              >
                https://venkateshcreations.github.io/portfolio/
              </a>
            </div>
            {appInfo && (
              <>
                <div>Platform: {appInfo.os} ({appInfo.arch})</div>
                <div className="truncate font-mono text-[10.5px]">Data: {appInfo.dataDir}</div>
                <div className="truncate font-mono text-[10.5px]">Cache: {appInfo.cacheDir}</div>
              </>
            )}
          </div>
        </div>
      )}
    </ModalFrame>
  );
}

function RelinkModal() {
  const project = useEditor((s) => s.project);
  const relinkMedia = useEditor((s) => s.relinkMedia);
  const removeMedia = useEditor((s) => s.removeMedia);
  const setModal = useEditor((s) => s.setModal);

  if (!project) return null;
  const missing = project.media.filter((m) => m.missing);

  return (
    <ModalFrame
      title="Relink Missing Media"
      subtitle={`${missing.length} file${missing.length === 1 ? '' : 's'} could not be found on disk`}
      icon={<Link2 size={16} />}
      widthClass="max-w-[580px]"
      onClose={() => setModal(null)}
      footer={
        <button type="button" className="btn btn-primary" onClick={() => setModal(null)}>
          Done
        </button>
      }
    >
      {missing.length === 0 ? (
        <div className="py-6 text-center text-[12.5px] text-muted">
          All project media files are linked and ready.
        </div>
      ) : (
        <div className="space-y-2">
          {missing.map((m) => (
            <div
              key={m.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-line bg-elev/60 p-3"
            >
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12.5px] font-semibold">{m.name}</div>
                <div className="truncate font-mono text-[10.5px] text-faint">{m.path}</div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  className="btn btn-soft text-[11px]"
                  onClick={() => void relinkMedia(m.id)}
                >
                  Locate…
                </button>
                <button
                  type="button"
                  className="btn btn-danger text-[11px]"
                  onClick={() => removeMedia(m.id, true)}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </ModalFrame>
  );
}

function ShortcutsModal() {
  const settings = useEditor((s) => s.settings);
  const setModal = useEditor((s) => s.setModal);

  const groups = ['File', 'Playback', 'Timeline', 'Editing', 'View'] as const;

  return (
    <ModalFrame
      title="Keyboard Shortcuts"
      subtitle="Customize any binding in Settings"
      icon={<Keyboard size={16} />}
      widthClass="max-w-[600px]"
      onClose={() => setModal(null)}
      footer={
        <>
          <button
            type="button"
            className="btn btn-soft"
            onClick={() => setModal({ type: 'settings', tab: 'shortcuts' })}
          >
            Customize Shortcuts
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setModal(null)}>
            Close
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {groups.map((group) => (
          <div key={group} className="rounded-xl border border-line bg-elev/40 p-3">
            <div className="panel-title mb-2">{group}</div>
            <div className="space-y-1.5">
              {SHORTCUT_ACTIONS.filter((a) => a.group === group).map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-2 text-[11.5px]">
                  <span className="text-muted">{a.label}</span>
                  <span className="kbd">{formatCombo(settings.shortcuts[a.id] || a.defaultCombo)}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </ModalFrame>
  );
}

function RecordModal() {
  const setModal = useEditor((s) => s.setModal);
  const importMedia = useEditor((s) => s.importMedia);
  const addMediaToTimeline = useEditor((s) => s.addMediaToTimeline);
  const toast = useEditor((s) => s.toast);

  const [mode, setMode] = useState<'mic' | 'screen'>('mic');
  const [recording, setRecording] = useState(false);
  const [saving, setSaving] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, [recording]);

  useEffect(() => {
    return () => {
      recorderRef.current?.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startRecording = async () => {
    try {
      const stream =
        mode === 'mic'
          ? await navigator.mediaDevices.getUserMedia({ audio: true })
          : await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const mimeType =
        mode === 'mic'
          ? MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : 'audio/webm'
          : MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
          ? 'video/webm;codecs=vp9,opus'
          : 'video/webm';
      const rec = new MediaRecorder(stream, { mimeType });
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size === 0) return;
        if (!isTauri()) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${mode}-${Date.now()}.webm`;
          a.click();
          URL.revokeObjectURL(url);
          toast('success', 'Recording downloaded');
          setModal(null);
          return;
        }
        setSaving(true);
        try {
          const buf = new Uint8Array(await blob.arrayBuffer());
          const fileName = `${mode === 'mic' ? 'voiceover' : 'screen'}-${Date.now()}.webm`;
          const path = await saveRecordedMedia(fileName, Array.from(buf));
          const items = await importMedia([path]);
          if (items[0]) {
            addMediaToTimeline(items[0].id);
            toast('success', 'Recording added to timeline');
          }
          setModal(null);
        } catch (err) {
          toast('error', 'Could not save recording', err instanceof Error ? err.message : String(err));
        } finally {
          setSaving(false);
        }
      };
      recorderRef.current = rec;
      setElapsed(0);
      setRecording(true);
      rec.start(250);
    } catch (err) {
      toast('error', 'Could not start capture', err instanceof Error ? err.message : String(err));
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  return (
    <ModalFrame
      title="Local Recorder"
      subtitle="Capture voiceover or screen directly into your timeline"
      icon={mode === 'mic' ? <Mic size={16} /> : <Monitor size={16} />}
      widthClass="max-w-[460px]"
      onClose={() => {
        if (!recording && !saving) setModal(null);
      }}
      footer={
        <>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={recording || saving}
            onClick={() => setModal(null)}
          >
            Cancel
          </button>
          {recording ? (
            <button type="button" className="btn btn-danger" onClick={stopRecording}>
              <Square size={12} />
              Stop & Add ({formatClock(elapsed)})
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              disabled={saving}
              onClick={() => void startRecording()}
            >
              {saving ? <LoaderCircle size={13} className="animate-spin" /> : <Mic size={13} />}
              {saving ? 'Saving…' : 'Start Recording'}
            </button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={recording || saving}
            className={`rounded-xl border p-3 text-left transition-colors ${
              mode === 'mic'
                ? 'border-accent/60 bg-accent/15 text-ink'
                : 'border-line bg-elev/60 text-muted hover:border-line2'
            }`}
            onClick={() => setMode('mic')}
          >
            <Mic size={18} className="mb-1.5 text-accent" />
            <div className="text-[12.5px] font-semibold">Voiceover (Mic)</div>
            <div className="text-[10.5px] text-faint">Record local narration audio</div>
          </button>
          <button
            type="button"
            disabled={recording || saving}
            className={`rounded-xl border p-3 text-left transition-colors ${
              mode === 'screen'
                ? 'border-accent/60 bg-accent/15 text-ink'
                : 'border-line bg-elev/60 text-muted hover:border-line2'
            }`}
            onClick={() => setMode('screen')}
          >
            <Monitor size={18} className="mb-1.5 text-accent2" />
            <div className="text-[12.5px] font-semibold">Screen Capture</div>
            <div className="text-[10.5px] text-faint">Record window or display</div>
          </button>
        </div>

        {recording && (
          <div className="flex items-center justify-between rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-[12px]">
            <span className="flex items-center gap-2 font-medium text-danger">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-danger" />
              Recording {mode === 'mic' ? 'microphone' : 'screen'}…
            </span>
            <span className="font-mono font-semibold">{formatClock(elapsed)}</span>
          </div>
        )}
      </div>
    </ModalFrame>
  );
}

export function Modals() {
  const modal = useEditor((s) => s.modal);
  const setModal = useEditor((s) => s.setModal);

  if (!modal) return null;

  if (modal.type === 'new') return <NewProjectModal />;
  if (modal.type === 'export') return <ExportModal />;
  if (modal.type === 'settings') return <SettingsModal initialTab={modal.tab} />;
  if (modal.type === 'relink') return <RelinkModal />;
  if (modal.type === 'record') return <RecordModal />;
  if (modal.type === 'shortcuts') return <ShortcutsModal />;

  if (modal.type === 'confirm') {
    return (
      <ModalFrame
        title={modal.title}
        icon={<AlertTriangle size={16} />}
        widthClass="max-w-[440px]"
        onClose={() => setModal(null)}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>
              Cancel
            </button>
            <button
              type="button"
              className={`btn ${modal.danger ? 'btn-danger' : 'btn-primary'}`}
              onClick={() => {
                setModal(null);
                modal.onConfirm();
              }}
            >
              {modal.confirmLabel || 'Confirm'}
            </button>
          </>
        }
      >
        <p className="text-[12.5px] leading-relaxed text-muted">{modal.message}</p>
      </ModalFrame>
    );
  }

  return null;
}
