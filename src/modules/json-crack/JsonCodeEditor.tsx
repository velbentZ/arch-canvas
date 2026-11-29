import { AlertTriangle, ArrowLeftRight, Sparkles, Wand2 } from 'lucide-react';
import { DEFAULT_JSON_SAMPLE } from '../../core/defaults';
import type { DataFormat, JsonParseDiagnostic } from './types';

interface JsonCodeEditorProps {
  source: string;
  format: DataFormat;
  error: JsonParseDiagnostic | null;
  nodeCount: number;
  maxDepth: number;
  onChangeSource: (next: string) => void;
  onConvertFormat: (target: DataFormat) => void;
  onFormatSource: () => void;
  onLoadPreset: (source: string, format: DataFormat) => void;
}

const K8S_YAML_SAMPLE = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: archcanvas-worker
  namespace: production
  labels:
    app: archcanvas
    tier: rendering
spec:
  replicas: 4
  selector:
    matchLabels:
      app: archcanvas
  template:
    spec:
      containers:
        - name: renderer
          image: ghcr.io/velbentz/arch-canvas:2.4.0
          ports:
            - containerPort: 8080
          resources:
            limits:
              cpu: "2"
              memory: 1Gi
`;

export function JsonCodeEditor({
  source,
  format,
  error,
  nodeCount,
  maxDepth,
  onChangeSource,
  onConvertFormat,
  onFormatSource,
  onLoadPreset,
}: JsonCodeEditorProps) {
  const otherFormat: DataFormat = format === 'json' ? 'yaml' : 'json';

  return (
    <aside
      aria-label="JSON and YAML code editor"
      className="flex h-full w-full flex-col border-r md:w-[360px] lg:w-[400px] shrink-0"
      style={{
        background: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Editor Header */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-1.5">
          <span
            className="rounded-md px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase"
            style={{
              background: 'var(--accent-soft)',
              color: 'var(--accent-primary)',
            }}
          >
            {format}
          </span>
          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {nodeCount} nodes · depth {maxDepth}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onConvertFormat(otherFormat)}
            title={`Convert to ${otherFormat.toUpperCase()}`}
            className="flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors hover:opacity-90"
            style={{
              background: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <ArrowLeftRight className="h-3 w-3" />
            <span>To {otherFormat.toUpperCase()}</span>
          </button>

          <button
            type="button"
            onClick={onFormatSource}
            title="Prettify current document"
            className="flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors hover:opacity-90"
            style={{
              background: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Wand2 className="h-3 w-3" />
            <span>Format</span>
          </button>
        </div>
      </div>

      {/* Quick Presets */}
      <div
        className="flex items-center gap-1.5 border-b px-3 py-1.5 text-[11px]"
        style={{
          background: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <Sparkles className="h-3 w-3 shrink-0" style={{ color: 'var(--accent-cyan)' }} />
        <span style={{ color: 'var(--text-muted)' }}>Samples:</span>
        <button
          type="button"
          onClick={() => onLoadPreset(DEFAULT_JSON_SAMPLE, 'json')}
          className="rounded px-1.5 py-0.5 font-medium transition-colors hover:opacity-80"
          style={{ color: 'var(--accent-primary)' }}
        >
          Cloud JSON
        </button>
        <button
          type="button"
          onClick={() => onLoadPreset(K8S_YAML_SAMPLE, 'yaml')}
          className="rounded px-1.5 py-0.5 font-medium transition-colors hover:opacity-80"
          style={{ color: 'var(--accent-cyan)' }}
        >
          Kubernetes YAML
        </button>
      </div>

      {/* Code Textarea */}
      <div className="relative min-h-0 flex-1">
        <textarea
          aria-label="JSON or YAML source"
          spellCheck={false}
          value={source}
          onChange={(e) => onChangeSource(e.target.value)}
          placeholder="Paste JSON or YAML here..."
          className="ac-scroll h-full w-full resize-none border-0 p-3.5 text-xs leading-relaxed outline-none"
          style={{
            background: 'var(--bg-code)',
            color: 'var(--text-primary)',
            fontFamily: 'var(--font-mono)',
          }}
        />
      </div>

      {/* Syntax Diagnostic Banner */}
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
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">
              Syntax Error
              {error.line !== undefined ? ` (Line ${error.line}${error.column !== undefined ? `, Col ${error.column}` : ''})` : ''}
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
          <span>Click any node or row to copy its JSONPath</span>
          <span>{source.length.toLocaleString()} chars</span>
        </div>
      )}
    </aside>
  );
}
