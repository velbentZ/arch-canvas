import { AlertTriangle, Check, Copy, Sparkles } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { copyTextToClipboard } from '../../core/exportUtils';
import type { MermaidDiagnostic, MermaidLook } from './renderer';
import { MERMAID_TEMPLATES, type MermaidTemplate } from './templates';

interface MermaidEditorPaneProps {
  code: string;
  templateId: string;
  diagramType: string;
  look: MermaidLook;
  error: MermaidDiagnostic | null;
  onChangeCode: (next: string) => void;
  onSelectTemplate: (template: MermaidTemplate) => void;
  onNotifyCopy: (copied: boolean) => void;
}

export function MermaidEditorPane({
  code,
  templateId,
  diagramType,
  look,
  error,
  onChangeCode,
  onSelectTemplate,
  onNotifyCopy,
}: MermaidEditorPaneProps) {
  const [justCopied, setJustCopied] = useState(false);

  const lineCount = code.length === 0 ? 0 : code.split('\n').length;

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(code);
    onNotifyCopy(ok);
    if (ok) {
      setJustCopied(true);
      window.setTimeout(() => setJustCopied(false), 1600);
    }
  };

  const handleEditorKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Tab') return;
    event.preventDefault();
    const target = event.currentTarget;
    const start = target.selectionStart;
    const end = target.selectionEnd;
    const nextValue = `${code.slice(0, start)}  ${code.slice(end)}`;
    onChangeCode(nextValue);
    window.requestAnimationFrame(() => {
      target.selectionStart = start + 2;
      target.selectionEnd = start + 2;
    });
  };

  return (
    <aside
      aria-label="Mermaid diagram code editor"
      className="flex h-full w-full shrink-0 flex-col border-r md:w-[370px] lg:w-[420px]"
      style={{
        background: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between gap-2 border-b px-3 py-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2">
          <span
            className="rounded-md px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase"
            style={{
              background: 'var(--accent-soft)',
              color: 'var(--accent-primary)',
            }}
          >
            {diagramType}
          </span>
          <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {lineCount} lines
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          title="Copy Mermaid source"
          className="flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors hover:opacity-90"
          style={{
            background: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          {justCopied ? (
            <Check className="h-3 w-3" aria-hidden="true" style={{ color: 'var(--accent-emerald)' }} />
          ) : (
            <Copy className="h-3 w-3" aria-hidden="true" />
          )}
          <span>{justCopied ? 'Copied' : 'Copy Code'}</span>
        </button>
      </div>

      {/* Curated Engineering Templates */}
      <div
        className="border-b px-3 py-2"
        style={{
          background: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
          <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" style={{ color: 'var(--accent-cyan)' }} />
          <span>Engineering Templates</span>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mermaid diagram templates">
          {MERMAID_TEMPLATES.map((tpl) => {
            const active = templateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                aria-pressed={active}
                title={tpl.description}
                onClick={() => onSelectTemplate(tpl)}
                className="ac-chip rounded-md border px-2 py-1 text-[11px] font-medium"
                style={{
                  background: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  color: active ? 'var(--accent-primary)' : 'var(--text-secondary)',
                }}
              >
                {tpl.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Code Textarea */}
      <div className="relative min-h-0 flex-1">
        <textarea
          aria-label="Mermaid diagram source"
          spellCheck={false}
          value={code}
          onChange={(e) => onChangeCode(e.target.value)}
          onKeyDown={handleEditorKeyDown}
          placeholder="flowchart LR&#10;  Client --> Gateway --> Service"
          className="ac-scroll h-full w-full resize-none border-0 p-3.5 text-xs leading-relaxed outline-none"
          style={{
            background: 'var(--bg-code)',
            color: 'var(--text-primary)',
            fontFamily: 'var(--font-mono)',
          }}
        />
      </div>

      {/* Syntax Diagnostic or Status Footer */}
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 border-t px-3 py-2.5 text-xs"
          style={{
            background: 'color-mix(in srgb, var(--accent-rose) 10%, var(--bg-surface))',
            borderColor: 'var(--accent-rose)',
            color: 'var(--accent-rose)',
          }}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">
              Mermaid Syntax Error
              {error.line !== undefined
                ? ` (Line ${error.line}${error.column !== undefined ? `, Col ${error.column}` : ''})`
                : ''}
            </p>
            <p className="mt-0.5 break-words opacity-90">{error.message}</p>
          </div>
        </div>
      ) : (
        <div
          className="flex items-center justify-between border-t px-3 py-1.5 text-[11px]"
          style={{
            background: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)',
          }}
        >
          <span>Live preview · {look === 'handDrawn' ? 'Hand-drawn' : 'Classic'} look</span>
          <span className="tabular-nums">{code.length.toLocaleString()} chars</span>
        </div>
      )}
    </aside>
  );
}
