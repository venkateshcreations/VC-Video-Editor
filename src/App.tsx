import { useEffect, useState, type DragEvent } from 'react';
import {
  AlertTriangle,
  Download,
  FilePlus2,
  FolderOpen,
  Home as HomeIcon,
  Import,
  Keyboard,
  LoaderCircle,
  Mic,
  Redo2,
  Save,
  Settings,
  Undo2,
} from 'lucide-react';
import { DEFAULT_SHORTCUTS } from './constants';
import { appWindow, isTauri } from './lib/tauri';
import { comboFromEvent, isEditableTarget, normalizeCombo, projectDuration, timeAgo } from './lib/utils';
import { useEditor } from './store/useEditor';
import { Home } from './components/Home';
import { Inspector } from './components/Inspector';
import { LeftPanel } from './components/LeftPanel';
import { Modals } from './components/Modals';
import { Preview } from './components/Preview';
import { Timeline } from './components/Timeline';
import { TitleBar } from './components/TitleBar';
import { Toasts } from './components/Toasts';

function EditorToolbar() {
  const project = useEditor((s) => s.project);
  const dirty = useEditor((s) => s.dirty);
  const past = useEditor((s) => s.past);
  const future = useEditor((s) => s.future);
  const lastSavedAt = useEditor((s) => s.lastSavedAt);
  const autosaving = useEditor((s) => s.autosaving);
  const busyLabel = useEditor((s) => s.busyLabel);
  const importingCount = useEditor((s) => s.importingCount);
  const previewQuality = useEditor((s) => s.previewQuality);

  const goHome = useEditor((s) => s.goHome);
  const requestNewProject = useEditor((s) => s.requestNewProject);
  const requestOpenProject = useEditor((s) => s.requestOpenProject);
  const saveProject = useEditor((s) => s.saveProject);
  const undo = useEditor((s) => s.undo);
  const redo = useEditor((s) => s.redo);
  const importMedia = useEditor((s) => s.importMedia);
  const setPreviewQuality = useEditor((s) => s.setPreviewQuality);
  const setModal = useEditor((s) => s.setModal);

  if (!project) return null;
  const missingCount = project.media.filter((m) => m.missing).length;

  return (
    <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-line bg-panel/90 px-3">
      <div className="flex items-center gap-1.5 min-w-0">
        <button type="button" className="btn btn-ghost" title="Back to Home" onClick={() => goHome()}>
          <HomeIcon size={14} />
          Home
        </button>
        <div className="divider-v" />
        <button type="button" className="icon-btn" title="New Project (Ctrl+N)" onClick={requestNewProject}>
          <FilePlus2 size={15} />
        </button>
        <button type="button" className="icon-btn" title="Open Project (Ctrl+O)" onClick={requestOpenProject}>
          <FolderOpen size={15} />
        </button>
        <button
          type="button"
          className="btn btn-soft"
          title="Save Project (Ctrl+S)"
          onClick={() => void saveProject(false)}
        >
          <Save size={13} />
          Save
          {dirty && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
        </button>

        <div className="divider-v" />

        <button
          type="button"
          className="icon-btn"
          title={past.length ? `Undo ${past[past.length - 1].label} (Ctrl+Z)` : 'Undo (Ctrl+Z)'}
          disabled={past.length === 0}
          onClick={undo}
        >
          <Undo2 size={15} />
        </button>
        <button
          type="button"
          className="icon-btn"
          title={future.length ? `Redo ${future[future.length - 1].label} (Ctrl+Y)` : 'Redo (Ctrl+Y)'}
          disabled={future.length === 0}
          onClick={redo}
        >
          <Redo2 size={15} />
        </button>

        <div className="divider-v" />

        <button
          type="button"
          className="btn btn-soft"
          disabled={importingCount > 0}
          onClick={() => void importMedia()}
        >
          <Import size={13} />
          {importingCount > 0 ? `Importing ${importingCount}…` : 'Import'}
        </button>

        <button
          type="button"
          className="btn btn-soft"
          title="Record Voiceover or Screen"
          onClick={() => setModal({ type: 'record' })}
        >
          <Mic size={13} />
          Record
        </button>

        {missingCount > 0 && (
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setModal({ type: 'relink' })}
          >
            <AlertTriangle size={13} />
            {missingCount} Missing
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {(busyLabel || autosaving) && (
          <span className="chip">
            <LoaderCircle size={11} className="animate-spin text-accent" />
            {busyLabel || 'Autosaving…'}
          </span>
        )}
        {!busyLabel && !autosaving && lastSavedAt && (
          <span className="hidden text-[11px] text-faint xl:inline">
            Saved {timeAgo(lastSavedAt)}
          </span>
        )}

        <select
          className="input h-7 w-[108px] text-[11px]"
          title="Preview Quality"
          value={previewQuality}
          onChange={(e) => setPreviewQuality(e.target.value as 'auto' | 'full' | 'proxy')}
        >
          <option value="auto">Preview: Auto</option>
          <option value="full">Preview: Full</option>
          <option value="proxy">Preview: Proxy</option>
        </select>

        <button
          type="button"
          className="icon-btn"
          title="Keyboard Shortcuts"
          onClick={() => setModal({ type: 'shortcuts' })}
        >
          <Keyboard size={15} />
        </button>
        <button
          type="button"
          className="icon-btn"
          title="Settings"
          onClick={() => setModal({ type: 'settings' })}
        >
          <Settings size={15} />
        </button>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setModal({ type: 'export' })}
        >
          <Download size={13} />
          Export
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const booted = useEditor((s) => s.booted);
  const boot = useEditor((s) => s.boot);
  const screen = useEditor((s) => s.screen);
  const project = useEditor((s) => s.project);
  const settings = useEditor((s) => s.settings);
  const modal = useEditor((s) => s.modal);
  const importMedia = useEditor((s) => s.importMedia);
  const importFromHome = useEditor((s) => s.importFromHome);

  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    if (!booted) void boot();
  }, [boot, booted]);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.style.zoom = String(settings.uiScale || 1);
  }, [settings.theme, settings.uiScale]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modal) return;
      const combo = comboFromEvent(e);
      if (!combo) return;

      const editable = isEditableTarget(e.target);
      const st = useEditor.getState();

      if (combo === 'Ctrl+Z') {
        if (editable) return;
        e.preventDefault();
        st.undo();
        return;
      }
      if (combo === 'Ctrl+Y' || combo === 'Ctrl+Shift+Z') {
        if (editable) return;
        e.preventDefault();
        st.redo();
        return;
      }

      const shortcuts = { ...DEFAULT_SHORTCUTS, ...st.settings.shortcuts };
      const matchId = Object.keys(shortcuts).find(
        (id) => normalizeCombo(shortcuts[id]) === combo
      );
      if (!matchId) return;

      const allowInEditable =
        matchId === 'newProject' ||
        matchId === 'openProject' ||
        matchId === 'saveProject' ||
        matchId === 'saveAs' ||
        matchId === 'exportVideo';

      if (editable && !allowInEditable) return;

      e.preventDefault();
      switch (matchId) {
        case 'newProject':
          st.requestNewProject();
          break;
        case 'openProject':
          st.requestOpenProject();
          break;
        case 'saveProject':
          if (st.project) void st.saveProject(false);
          break;
        case 'saveAs':
          if (st.project) void st.saveProject(true);
          break;
        case 'importMedia':
          if (st.project) void st.importMedia();
          else void st.importFromHome();
          break;
        case 'exportVideo':
          if (st.project) st.setModal({ type: 'export' });
          break;
        case 'playPause':
          if (st.project) st.togglePlay();
          break;
        case 'goStart':
          if (st.project) st.setTime(0);
          break;
        case 'goEnd':
          if (st.project) st.setTime(projectDuration(st.project));
          break;
        case 'prevFrame':
          if (st.project) st.stepFrame(-1);
          break;
        case 'nextFrame':
          if (st.project) st.stepFrame(1);
          break;
        case 'splitAtPlayhead':
          if (st.project) st.splitAtPlayhead();
          break;
        case 'addMarker':
          if (st.project) st.addMarker();
          break;
        case 'deleteSelection':
          if (st.project) st.deleteSelection(false);
          break;
        case 'rippleDelete':
          if (st.project) st.deleteSelection(true);
          break;
        case 'duplicateSelection':
          if (st.project) st.duplicateSelection();
          break;
        case 'copySelection':
          if (st.project) st.copySelection();
          break;
        case 'pasteAtPlayhead':
          if (st.project) st.pasteAtPlayhead();
          break;
        case 'zoomIn':
          if (st.project) st.zoomTimeline(1.25);
          break;
        case 'zoomOut':
          if (st.project) st.zoomTimeline(0.8);
          break;
        case 'toggleSnap':
          if (st.project) st.setSnap(!st.snap);
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal]);

  useEffect(() => {
    if (!isTauri()) return;
    let unlisten: (() => void) | null = null;
    let cancelled = false;
    void appWindow()
      .onDragDropEvent((event) => {
        if (event.payload.type === 'enter' || event.payload.type === 'over') {
          setDragOver(true);
        } else if (event.payload.type === 'leave') {
          setDragOver(false);
        } else if (event.payload.type === 'drop') {
          setDragOver(false);
          const paths = event.payload.paths;
          if (paths && paths.length > 0) {
            const st = useEditor.getState();
            if (st.screen === 'editor' && st.project) {
              void st.importMedia(paths);
            } else {
              void st.importFromHome(paths);
            }
          }
        }
      })
      .then((fn) => {
        if (cancelled) fn();
        else unlisten = fn;
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  const handleHtmlDrop = (e: DragEvent<HTMLDivElement>) => {
    setDragOver(false);
    const files = Array.from(e.dataTransfer?.files ?? []);
    const paths = files
      .map((f) => (f as File & { path?: string }).path)
      .filter((p): p is string => !!p);
    if (paths.length > 0) {
      e.preventDefault();
      if (screen === 'editor' && project) void importMedia(paths);
      else void importFromHome(paths);
    }
  };

  return (
    <div
      className="app-shell relative flex h-full w-full flex-col overflow-hidden"
      onDragOver={(e) => {
        if (e.dataTransfer?.types.includes('Files')) {
          e.preventDefault();
          setDragOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragOver(false);
      }}
      onDrop={handleHtmlDrop}
    >
      <TitleBar />

      {screen === 'home' || !project ? (
        <Home />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <EditorToolbar />
          <div className="flex min-h-0 flex-1 overflow-hidden">
            <LeftPanel />
            <Preview />
            <Inspector />
          </div>
          <Timeline />
        </div>
      )}

      {dragOver && (
        <div className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center bg-bg/75 backdrop-blur-sm">
          <div className="rounded-2xl border-2 border-dashed border-accent bg-panel/90 px-8 py-6 text-center shadow-pop">
            <Import size={28} className="mx-auto mb-2 text-accent" />
            <div className="font-display text-[16px] font-semibold">Drop media files to import</div>
            <div className="mt-1 text-[12px] text-muted">Video, audio, and images supported</div>
          </div>
        </div>
      )}

      <Modals />
      <Toasts />
    </div>
  );
}
