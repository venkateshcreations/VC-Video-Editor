import { Minus, Square, X } from 'lucide-react';
import { APP_NAME } from '../constants';
import { isTauri } from '../lib/tauri';
import { winClose, winMinimize, winToggleMaximize } from '../lib/tauri';
import { useEditor } from '../store/useEditor';

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <div
      className="relative flex shrink-0 items-center justify-center rounded-lg text-white"
      style={{
        width: size,
        height: size,
        background: 'linear-gradient(135deg, rgb(var(--c-accent)), rgb(var(--c-accent2)))',
        boxShadow: '0 4px 14px -4px rgb(var(--c-accent) / 0.75)',
      }}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" width={size * 0.58} height={size * 0.58} fill="none">
        <path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 17.5v-11Z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.6" />
        <path d="M10 8.8v6.4l5.2-3.2L10 8.8Z" fill="currentColor" />
      </svg>
    </div>
  );
}

export function TitleBar() {
  const screen = useEditor((s) => s.screen);
  const project = useEditor((s) => s.project);
  const dirty = useEditor((s) => s.dirty);
  const desktop = isTauri();

  return (
    <header
      className="titlebar select-none"
      data-tauri-drag-region
      onDoubleClick={() => {
        if (desktop) void winToggleMaximize();
      }}
    >
      <div className="flex items-center gap-2 pl-1" data-tauri-drag-region>
        <LogoMark size={25} />
        <div className="flex items-baseline gap-2" data-tauri-drag-region>
          <span className="font-display text-[13px] font-semibold tracking-tight">{APP_NAME}</span>
          {screen === 'editor' && project && (
            <>
              <span className="text-faint">/</span>
              <span className="max-w-[300px] truncate text-[12px] text-muted">
                {project.name}
                {dirty ? ' •' : ''}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex-1" data-tauri-drag-region />

      <div className="no-drag flex items-center gap-0.5">
        <button type="button" className="icon-btn h-8 w-9 rounded-md" aria-label="Minimize" onClick={() => void winMinimize()}>
          <Minus size={15} />
        </button>
        <button type="button" className="icon-btn h-8 w-9 rounded-md" aria-label="Maximize" onClick={() => void winToggleMaximize()}>
          <Square size={12} />
        </button>
        <button
          type="button"
          className="icon-btn h-8 w-9 rounded-md hover:!bg-danger/20 hover:!text-danger"
          aria-label="Close"
          onClick={() => {
            if (isTauri()) void winClose();
            else window.close();
          }}
        >
          <X size={15} />
        </button>
      </div>
    </header>
  );
}
