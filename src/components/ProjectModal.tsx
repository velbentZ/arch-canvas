import {
  Download,
  Monitor,
  Moon,
  RotateCcw,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { downloadTextFile, sanitizeFilename } from '../core/exportUtils';
import { parseImportedDocument, serializeDocument } from '../core/storage';
import { useWorkbench } from '../core/store';
import type { ThemePreference } from '../core/types';

interface ProjectModalProps {
  open: boolean;
  onClose: () => void;
}

export function ProjectModal({ open, onClose }: ProjectModalProps) {
  const {
    doc,
    themePreference,
    resolvedTheme,
    setProjectName,
    replaceDocument,
    resetDocument,
    setTheme,
    pushToast,
  } = useWorkbench();

  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [nameInput, setNameInput] = useState(doc.name);
  const [importError, setImportError] = useState<string | null>(null);

  useEffect(() => {
    setNameInput(doc.name);
  }, [doc.name, open]);

  // Sync open state with native <dialog> showModal() / close()
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Reset returnValue on close & add pointer-bounds fallback when `closedBy` is unsupported
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', handleClose);

    let cleanupBackdrop: (() => void) | undefined;
    if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      const onDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) {
          dialog.close();
        }
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      cleanupBackdrop = () => {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      cleanupBackdrop?.();
    };
  }, [onClose]);

  const handleExportProject = () => {
    const filename = `${sanitizeFilename(doc.name)}.archcanvas.json`;
    downloadTextFile(serializeDocument(doc), filename, 'application/json;charset=utf-8');
    pushToast({
      title: 'Project exported',
      description: `Saved ${filename}`,
      tone: 'success',
    });
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setImportError(null);
    const text = await file.text();
    const result = parseImportedDocument(text);
    if (!result.ok) {
      setImportError(result.error);
      pushToast({
        title: 'Import failed',
        description: result.error,
        tone: 'error',
      });
      return;
    }

    replaceDocument(result.document);
    pushToast({
      title: 'Project imported',
      description: `Loaded "${result.document.name}"`,
      tone: 'success',
    });
    dialogRef.current?.close();
  };

  const handleReset = () => {
    resetDocument();
    setImportError(null);
    pushToast({
      title: 'Workspace reset',
      description: 'Restored default ArchCanvas sample project.',
      tone: 'info',
    });
    dialogRef.current?.close();
  };

  const themeOptions: Array<{
    value: ThemePreference;
    label: string;
    detail: string;
    icon: typeof Monitor;
  }> = [
    {
      value: 'system',
      label: 'System',
      detail: `Currently ${resolvedTheme}`,
      icon: Monitor,
    },
    { value: 'light', label: 'Light', detail: 'Always bright', icon: Sun },
    { value: 'dark', label: 'Dark', detail: 'Always dark', icon: Moon },
  ];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="project-modal-title"
      className="ac-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div
        className="flex items-center justify-between border-b px-5 py-4"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <h1 id="project-modal-title" className="text-base font-semibold">
            Project &amp; Workbench Settings
          </h1>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            Manage local persistence, JSON project portability, and color appearance.
          </p>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close project settings"
          className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:opacity-80"
          style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="ac-scroll flex flex-col gap-5 overflow-y-auto p-5">
        {/* Project Metadata */}
        <section className="flex flex-col gap-2">
          <label
            htmlFor="project-name-input"
            className="text-xs font-semibold tracking-wide uppercase"
            style={{ color: 'var(--text-secondary)' }}
          >
            Project Name
          </label>
          <div className="flex gap-2">
            <input
              id="project-name-input"
              type="text"
              autoFocus
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="flex-1 rounded-lg border px-3 py-2 text-sm outline-none"
              style={{
                background: 'var(--bg-code)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            />
            <button
              type="button"
              onClick={() => {
                setProjectName(nameInput);
                pushToast({ title: 'Project renamed', tone: 'success' });
              }}
              className="rounded-lg px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style={{ background: 'var(--accent-primary)' }}
            >
              Save
            </button>
          </div>
        </section>

        {/* Appearance Tri-State Selector */}
        <section className="flex flex-col gap-2">
          <span
            className="text-xs font-semibold tracking-wide uppercase"
            style={{ color: 'var(--text-secondary)' }}
          >
            Appearance
          </span>
          <div className="grid grid-cols-3 gap-2">
            {themeOptions.map((option) => {
              const Icon = option.icon;
              const selected = themePreference === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setTheme(option.value)}
                  aria-pressed={selected}
                  className="flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all"
                  style={
                    selected
                      ? {
                          background: 'var(--accent-soft)',
                          borderColor: 'var(--accent-primary)',
                          color: 'var(--text-primary)',
                        }
                      : {
                          background: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }
                  }
                >
                  <Icon className="h-4 w-4" />
                  <span className="text-xs font-semibold">{option.label}</span>
                  <span className="text-[11px] opacity-80">{option.detail}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Project JSON Import / Export */}
        <section className="flex flex-col gap-2.5">
          <span
            className="text-xs font-semibold tracking-wide uppercase"
            style={{ color: 'var(--text-secondary)' }}
          >
            Portable Project File (.archcanvas.json)
          </span>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleExportProject}
              className="flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors hover:opacity-90"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <Download className="h-4 w-4" style={{ color: 'var(--accent-cyan)' }} />
              Export Project JSON
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors hover:opacity-90"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <Upload className="h-4 w-4" style={{ color: 'var(--accent-emerald)' }} />
              Import Project JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
              aria-label="Import ArchCanvas JSON file"
            />
          </div>

          {importError && (
            <p
              role="alert"
              className="rounded-lg border px-3 py-2 text-xs"
              style={{
                borderColor: 'var(--accent-rose)',
                color: 'var(--accent-rose)',
                background: 'var(--bg-code)',
              }}
            >
              {importError}
            </p>
          )}
        </section>

        {/* Danger Zone */}
        <section
          className="flex items-center justify-between rounded-xl border p-3.5"
          style={{
            background: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div>
            <p className="text-xs font-semibold">Reset Workspace</p>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Restore the built-in cloud architecture demo across all studios.
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors hover:opacity-90"
            style={{
              borderColor: 'var(--accent-rose)',
              color: 'var(--accent-rose)',
              background: 'var(--bg-surface)',
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </section>
      </div>
    </dialog>
  );
}
