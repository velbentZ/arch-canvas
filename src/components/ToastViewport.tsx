import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useWorkbench } from '../core/store';

export function ToastViewport() {
  const { toasts, dismissToast } = useWorkbench();

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2"
    >
      {toasts.map((toast) => {
        const accent =
          toast.tone === 'success'
            ? 'var(--accent-emerald)'
            : toast.tone === 'error'
              ? 'var(--accent-rose)'
              : toast.tone === 'warning'
                ? 'var(--accent-amber)'
                : 'var(--accent-primary)';

        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'error' || toast.tone === 'warning'
              ? AlertCircle
              : Info;

        return (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto flex items-start gap-2.5 rounded-xl border p-3"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              boxShadow: 'var(--shadow-md)',
            }}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color: accent }} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                {toast.title}
              </p>
              {toast.description && (
                <p className="mt-0.5 text-[11px] break-words" style={{ color: 'var(--text-secondary)' }}>
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 opacity-60 transition-opacity hover:opacity-100"
              style={{ color: 'var(--text-secondary)' }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
