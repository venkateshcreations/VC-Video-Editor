import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useEditor } from '../store/useEditor';

const ICONS = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
};

const TONES = {
  info: 'text-accent2',
  success: 'text-ok',
  warning: 'text-warn',
  error: 'text-danger',
};

export function Toasts() {
  const toasts = useEditor((s) => s.toasts);
  const dismiss = useEditor((s) => s.dismissToast);

  if (!toasts.length) return null;

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[120] flex w-[340px] max-w-[calc(100vw-32px)] flex-col gap-2">
      {toasts.map((toast) => {
        const Icon = ICONS[toast.type];
        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex animate-slideIn items-start gap-2.5 rounded-xl border border-line bg-panel/95 p-3 shadow-pop backdrop-blur"
          >
            <Icon size={16} className={`mt-0.5 shrink-0 ${TONES[toast.type]}`} />
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-semibold leading-snug">{toast.title}</div>
              {toast.message && (
                <div className="mt-0.5 break-words text-[11px] leading-relaxed text-muted">{toast.message}</div>
              )}
            </div>
            <button
              type="button"
              className="icon-btn h-6 w-6"
              aria-label="Dismiss notification"
              onClick={() => dismiss(toast.id)}
            >
              <X size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
