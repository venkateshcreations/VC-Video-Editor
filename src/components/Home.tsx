import { useEffect } from 'react';
import {
  ArrowRight,
  Clock,
  FilePlus2,
  Film,
  FolderOpen,
  HardDrive,
  History,
  Import,
  Layers,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { APP_NAME } from '../constants';
import { formatBytes, formatClock, formatDateTime, timeAgo } from '../lib/utils';
import { useEditor } from '../store/useEditor';
import { LogoMark } from './TitleBar';

export function Home() {
  const booted = useEditor((s) => s.booted);
  const boot = useEditor((s) => s.boot);
  const recent = useEditor((s) => s.recent);
  const autosaves = useEditor((s) => s.autosaves);
  const appInfo = useEditor((s) => s.appInfo);
  const importingCount = useEditor((s) => s.importingCount);
  const requestNewProject = useEditor((s) => s.requestNewProject);
  const requestOpenProject = useEditor((s) => s.requestOpenProject);
  const importFromHome = useEditor((s) => s.importFromHome);
  const openProjectPath = useEditor((s) => s.openProjectPath);
  const recoverAutosave = useEditor((s) => s.recoverAutosave);
  const discardAutosave = useEditor((s) => s.discardAutosave);

  useEffect(() => {
    void boot();
  }, [boot]);

  return (
    <div className="app-shell min-h-0 flex-1 overflow-y-auto scroll-thin">
      <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-8 px-8 py-9">
        <section className="relative overflow-hidden rounded-3xl border border-line bg-panel/75 p-8 shadow-panel backdrop-blur">
          <div
            className="pointer-events-none absolute -right-16 -top-24 h-[380px] w-[380px] rounded-full opacity-40 blur-3xl"
            style={{ background: 'radial-gradient(circle, rgb(var(--c-accent)), transparent 65%)' }}
          />
          <div
            className="pointer-events-none absolute bottom-[-180px] left-1/3 h-[320px] w-[420px] rounded-full opacity-30 blur-3xl"
            style={{ background: 'radial-gradient(circle, rgb(var(--c-accent2)), transparent 65%)' }}
          />

          <div className="relative flex flex-wrap items-start justify-between gap-8">
            <div className="max-w-[590px]">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent/10 px-3 py-1 text-[11px] font-medium text-accent">
                <ShieldCheck size={13} />
                100% offline · private by design
              </div>
              <h1 className="font-display text-[42px] font-semibold leading-[1.08] tracking-[-0.03em]">
                Make something worth
                <br />
                <span className="bg-gradient-to-r from-accent via-accent2 to-accent3 bg-clip-text text-transparent">
                  watching.
                </span>
              </h1>
              <p className="mt-4 max-w-[500px] text-[13.5px] leading-relaxed text-muted">
                A fast, focused desktop editor for trimming, layering, styling, and exporting your videos.
                Nothing leaves your computer.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-2.5">
                <button type="button" className="btn btn-primary btn-lg" onClick={requestNewProject} disabled={!booted}>
                  <FilePlus2 size={16} />
                  New Project
                </button>
                <button type="button" className="btn btn-soft btn-lg" onClick={requestOpenProject} disabled={!booted}>
                  <FolderOpen size={16} />
                  Open Project
                </button>
                <button type="button" className="btn btn-soft btn-lg" onClick={() => void importFromHome()} disabled={!booted || importingCount > 0}>
                  <Import size={16} />
                  {importingCount > 0 ? `Importing ${importingCount}…` : 'Import Media'}
                </button>
              </div>

              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-faint">
                <span className="inline-flex items-center gap-1.5"><WifiOff size={12} /> No internet required</span>
                <span className="inline-flex items-center gap-1.5"><HardDrive size={12} /> Local files only</span>
                <span className="inline-flex items-center gap-1.5"><Sparkles size={12} /> No account or sign-up</span>
              </div>
            </div>

            <div className="relative hidden w-[300px] shrink-0 lg:block">
              <div className="rounded-2xl border border-line bg-bg/55 p-3 shadow-panel">
                <div className="mb-3 flex items-center gap-1.5 px-1">
                  <span className="h-2 w-2 rounded-full bg-danger/70" />
                  <span className="h-2 w-2 rounded-full bg-warn/70" />
                  <span className="h-2 w-2 rounded-full bg-ok/70" />
                </div>
                <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-xl border border-line bg-[#070a12]">
                  <div className="absolute inset-0 opacity-80" style={{ background: 'radial-gradient(ellipse at 50% 45%, #28315f 0%, #0b0f1c 62%, #05070c 100%)' }} />
                  <div className="relative z-10 text-center">
                    <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/25">
                      <Film size={18} />
                    </div>
                    <div className="font-display text-[10px] font-semibold uppercase tracking-[0.28em] text-white/85">Your next story</div>
                  </div>
                </div>
                <div className="mt-3 space-y-1.5">
                  <div className="relative h-5 rounded-md border border-video/30 bg-video/20">
                    <div className="absolute bottom-1 left-1.5 top-1 w-[64%] rounded-sm bg-video/55" />
                  </div>
                  <div className="relative h-5 rounded-md border border-textc/30 bg-textc/20">
                    <div className="absolute bottom-1 left-[22%] top-1 w-[38%] rounded-sm bg-textc/55" />
                  </div>
                  <div className="relative h-5 rounded-md border border-audio/30 bg-audio/20">
                    <div className="absolute bottom-1 left-[5%] top-1 flex w-[78%] items-end gap-[2px] opacity-70">
                      {Array.from({ length: 36 }, (_, i) => (
                        <span key={i} className="flex-1 rounded-sm bg-audio" style={{ height: `${25 + ((i * 37) % 68)}%` }} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.35fr_1fr]">
          <section className="card flex min-h-[300px] flex-col p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History size={15} className="text-accent" />
                <h2 className="text-[13px] font-semibold">Recent Projects</h2>
              </div>
              <span className="chip">{recent.length}</span>
            </div>
            {recent.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line py-12 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-elev text-faint">
                  <FolderOpen size={19} />
                </div>
                <div className="text-[12.5px] font-medium">No recent projects yet</div>
                <div className="max-w-[280px] text-[11.5px] leading-relaxed text-faint">
                  Create a blank project or import media to get started. Your projects stay right on your computer.
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                {recent.map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => void openProjectPath(item.path)}
                    className="group flex items-center gap-3 rounded-xl border border-transparent px-2.5 py-2.5 text-left transition hover:border-line hover:bg-hover"
                  >
                    <div
                      className="relative flex h-12 w-[76px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line"
                      style={{
                        background: item.poster
                          ? undefined
                          : `linear-gradient(135deg, hsl(${(item.name.length * 43) % 360} 55% 34%), hsl(${(item.name.length * 43 + 55) % 360} 52% 20%))`,
                      }}
                    >
                      {item.poster ? (
                        <img src={item.poster} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Film size={17} className="text-white/70" />
                      )}
                      {item.missing && (
                        <span className="absolute inset-0 flex items-center justify-center bg-danger/75 text-[9px] font-bold uppercase tracking-wide text-white">
                          Missing
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12.5px] font-semibold">{item.name}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10.5px] text-faint">
                        <span>{item.savedAt ? timeAgo(item.savedAt) : 'Recently'}</span>
                        {item.width && item.height && <span>{item.width}×{item.height}</span>}
                        {item.clipCount !== undefined && <span>{item.clipCount} clips</span>}
                        {item.duration !== undefined && item.duration > 0 && <span>{formatClock(item.duration)}</span>}
                      </div>
                      <div className="mt-0.5 truncate text-[10px] text-faint/80">{item.path}</div>
                    </div>
                    <ArrowRight size={15} className="shrink-0 text-faint opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="card flex min-h-[300px] flex-col p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <RotateCcw size={15} className="text-warn" />
                <h2 className="text-[13px] font-semibold">Autosave Recovery</h2>
              </div>
              <span className="chip">{autosaves.length}</span>
            </div>
            {autosaves.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line py-12 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-elev text-faint">
                  <Clock size={19} />
                </div>
                <div className="text-[12.5px] font-medium">You're all caught up</div>
                <div className="max-w-[240px] text-[11.5px] leading-relaxed text-faint">
                  Automatic backups appear here if the editor closes before you save.
                </div>
              </div>
            ) : (
              <div className="flex max-h-[360px] flex-col gap-2 overflow-y-auto scroll-thin pr-1">
                {autosaves.map((item) => (
                  <div key={item.id} className="rounded-xl border border-line bg-elev/50 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-[12.5px] font-semibold">{item.name}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[10.5px] text-faint">
                          <span>{formatClock(item.duration)}</span>
                          <span>·</span>
                          <span>{item.clipCount} clips</span>
                          <span>·</span>
                          <span title={formatDateTime(item.savedAt)}>{timeAgo(item.savedAt)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <button type="button" className="btn btn-primary h-7 flex-1 text-[11px]" onClick={() => void recoverAutosave(item.id)}>
                        <RotateCcw size={12} />
                        Recover
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost h-7 px-2 text-[11px]"
                        title="Discard autosave"
                        onClick={() => void discardAutosave(item.id)}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-[11px] text-faint">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <LogoMark size={16} />
              {APP_NAME}
              {appInfo?.appVersion ? ` v${appInfo.appVersion}` : ''}
            </span>
            <span>
              Venkatesh Ammireddy (Creative UX Director · AI-Native UX Architect · Design Director)
            </span>
            <a
              href="https://venkateshcreations.github.io/portfolio/"
              target="_blank"
              rel="noreferrer"
              className="text-accent hover:underline"
            >
              https://venkateshcreations.github.io/portfolio/
            </a>
            {appInfo && <span>{appInfo.os} · {appInfo.arch}</span>}
          </div>
          <div className="flex items-center gap-4">
            <button type="button" className="text-muted transition hover:text-ink" onClick={() => useEditor.getState().setModal({ type: 'shortcuts' })}>
              Keyboard shortcuts
            </button>
            <button type="button" className="text-muted transition hover:text-ink" onClick={() => useEditor.getState().setModal({ type: 'settings', tab: 'general' })}>
              Settings
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
