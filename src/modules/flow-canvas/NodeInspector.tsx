import { Copy, RotateCcw, SlidersHorizontal, Trash2, Workflow } from 'lucide-react';
import type { ArchNodeKind, FlowArchEdge, FlowArchNode, LayoutDirection } from '../../core/types';
import { ARCH_ACCENT_PRESETS, ARCH_CATALOG } from './catalog';

interface NodeInspectorProps {
  selectedNode: FlowArchNode | null;
  selectedEdge: FlowArchEdge | null;
  nodeCount: number;
  edgeCount: number;
  direction: LayoutDirection;
  onUpdateNode: (nodeId: string, patch: Partial<FlowArchNode['data']>) => void;
  onDuplicateNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onUpdateEdge: (edgeId: string, patch: Partial<Pick<FlowArchEdge, 'label' | 'animated'>>) => void;
  onDeleteEdge: (edgeId: string) => void;
  onOpenInMermaid: () => void;
  onResetSample: () => void;
}

export function NodeInspector({
  selectedNode,
  selectedEdge,
  nodeCount,
  edgeCount,
  direction,
  onUpdateNode,
  onDuplicateNode,
  onDeleteNode,
  onUpdateEdge,
  onDeleteEdge,
  onOpenInMermaid,
  onResetSample,
}: NodeInspectorProps) {
  return (
    <aside
      aria-label="Node and edge property inspector"
      className="ac-scroll flex h-auto w-full shrink-0 flex-col overflow-y-auto border-t md:h-full md:w-[272px] md:border-t-0 md:border-l"
      style={{
        background: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div
        className="flex items-center gap-2 border-b px-3.5 py-2.5"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" style={{ color: 'var(--accent-primary)' }} />
        <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
          {selectedNode ? 'Node Inspector' : selectedEdge ? 'Connection Inspector' : 'Canvas Overview'}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-3.5">
        {selectedNode ? (
          <>
            <div className="space-y-1.5">
              <label
                htmlFor="arch-node-label"
                className="block text-[11px] font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                Node Label
              </label>
              <input
                id="arch-node-label"
                type="text"
                value={selectedNode.data.label}
                onChange={(e) => onUpdateNode(selectedNode.id, { label: e.target.value })}
                className="w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none focus-visible:outline-2"
                style={{
                  background: 'var(--bg-code)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                  outlineColor: 'var(--ring-accent)',
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="arch-node-subtitle"
                className="block text-[11px] font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                Subtitle / Tech Stack
              </label>
              <input
                id="arch-node-subtitle"
                type="text"
                value={selectedNode.data.subtitle ?? ''}
                onChange={(e) => onUpdateNode(selectedNode.id, { subtitle: e.target.value })}
                placeholder="e.g. gRPC · Node 22"
                className="w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none focus-visible:outline-2"
                style={{
                  background: 'var(--bg-code)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                  outlineColor: 'var(--ring-accent)',
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="arch-node-kind"
                className="block text-[11px] font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                Component Type
              </label>
              <select
                id="arch-node-kind"
                value={selectedNode.data.kind}
                onChange={(e) => onUpdateNode(selectedNode.id, { kind: e.target.value as ArchNodeKind })}
                className="w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none focus-visible:outline-2"
                style={{
                  background: 'var(--bg-code)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                  outlineColor: 'var(--ring-accent)',
                }}
              >
                {ARCH_CATALOG.map((item) => (
                  <option key={item.kind} value={item.kind}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                Accent Color
              </span>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Node accent color">
                {ARCH_ACCENT_PRESETS.map((preset) => {
                  const active = selectedNode.data.accent === preset.value;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-label={`Accent ${preset.label}`}
                      aria-pressed={active}
                      title={preset.label}
                      onClick={() => onUpdateNode(selectedNode.id, { accent: preset.value })}
                      className="flex h-6 w-6 items-center justify-center rounded-full border transition-transform hover:scale-105"
                      style={{
                        background: preset.swatch,
                        borderColor: active ? 'var(--text-primary)' : 'var(--border-strong)',
                        boxShadow: active ? '0 0 0 2px var(--bg-surface), 0 0 0 4px var(--ring-accent)' : undefined,
                      }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="mt-auto flex items-center gap-2 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                onClick={() => onDuplicateNode(selectedNode.id)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:opacity-90"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Duplicate</span>
              </button>
              <button
                type="button"
                onClick={() => onDeleteNode(selectedNode.id)}
                className="flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:opacity-90"
                style={{
                  background: 'color-mix(in srgb, var(--accent-rose) 12%, var(--bg-surface))',
                  borderColor: 'var(--accent-rose)',
                  color: 'var(--accent-rose)',
                }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>
            </div>
          </>
        ) : selectedEdge ? (
          <>
            <div className="space-y-1.5">
              <label
                htmlFor="arch-edge-label"
                className="block text-[11px] font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                Connection Label
              </label>
              <input
                id="arch-edge-label"
                type="text"
                value={selectedEdge.label ?? ''}
                onChange={(e) => onUpdateEdge(selectedEdge.id, { label: e.target.value })}
                placeholder="e.g. HTTPS / gRPC / Async"
                className="w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none focus-visible:outline-2"
                style={{
                  background: 'var(--bg-code)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                  outlineColor: 'var(--ring-accent)',
                }}
              />
            </div>

            <label
              className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <input
                type="checkbox"
                checked={Boolean(selectedEdge.animated)}
                onChange={(e) => onUpdateEdge(selectedEdge.id, { animated: e.target.checked })}
                style={{ accentColor: 'var(--accent-primary)' }}
              />
              <span>Animated / async flow stream</span>
            </label>

            <div className="mt-auto border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                onClick={() => onDeleteEdge(selectedEdge.id)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:opacity-90"
                style={{
                  background: 'color-mix(in srgb, var(--accent-rose) 12%, var(--bg-surface))',
                  borderColor: 'var(--accent-rose)',
                  color: 'var(--accent-rose)',
                }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete Connection</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div
              className="rounded-xl border p-3"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                Architecture Summary
              </p>
              <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border p-2" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                  <dt className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Nodes</dt>
                  <dd className="mt-0.5 text-sm font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>{nodeCount}</dd>
                </div>
                <div className="rounded-lg border p-2" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                  <dt className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Edges</dt>
                  <dd className="mt-0.5 text-sm font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>{edgeCount}</dd>
                </div>
                <div className="rounded-lg border p-2" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                  <dt className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Flow</dt>
                  <dd className="mt-0.5 text-sm font-bold" style={{ color: 'var(--accent-primary)' }}>{direction}</dd>
                </div>
              </dl>
            </div>

            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Select any component or connection on the canvas to edit its label, subtitle, semantic type, accent color, or stream animation.
            </p>

            <div className="mt-auto flex flex-col gap-2 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                onClick={onOpenInMermaid}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                style={{ background: 'var(--accent-primary)' }}
              >
                <Workflow className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open in Mermaid Studio</span>
              </button>

              <button
                type="button"
                onClick={onResetSample}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:opacity-90"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Sample Architecture</span>
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
