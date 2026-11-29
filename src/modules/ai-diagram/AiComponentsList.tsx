import { ArrowRight } from 'lucide-react';
import type { FlowArchEdge, FlowArchNode } from '../../core/types';
import { ARCH_CATALOG_BY_KIND } from '../flow-canvas/catalog';

interface AiComponentsListProps {
  nodes: readonly FlowArchNode[];
  edges: readonly FlowArchEdge[];
}

export function AiComponentsList({ nodes, edges }: AiComponentsListProps) {
  const nodeLabelById = new Map(nodes.map((node) => [node.id, node.data.label]));

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div
        className="flex flex-col gap-2 rounded-2xl border p-3.5"
        style={{
          background: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <h3
          className="text-[11px] font-semibold tracking-wide uppercase"
          style={{ color: 'var(--text-secondary)' }}
        >
          Inferred Nodes ({nodes.length})
        </h3>
        <ul className="flex flex-col gap-1.5">
          {nodes.map((node) => {
            const catalog = ARCH_CATALOG_BY_KIND[node.data.kind];
            return (
              <li
                key={node.id}
                className="flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {node.data.label}
                  </p>
                  {node.data.subtitle && (
                    <p className="truncate text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      {node.data.subtitle}
                    </p>
                  )}
                </div>
                <span
                  className="shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold"
                  style={{
                    background: 'var(--bg-surface)',
                    color: catalog.accent,
                  }}
                >
                  {catalog.shortTag}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <div
        className="flex flex-col gap-2 rounded-2xl border p-3.5"
        style={{
          background: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <h3
          className="text-[11px] font-semibold tracking-wide uppercase"
          style={{ color: 'var(--text-secondary)' }}
        >
          Connections ({edges.length})
        </h3>
        {edges.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            No directed connections detected.
          </p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {edges.map((edge) => (
              <li
                key={edge.id}
                className="flex flex-wrap items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                  {nodeLabelById.get(edge.source) ?? edge.source}
                </span>
                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: edge.animated ? 'var(--accent-amber)' : 'var(--text-muted)' }}
                  aria-hidden="true"
                />
                <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                  {nodeLabelById.get(edge.target) ?? edge.target}
                </span>
                {edge.label && (
                  <span
                    className="ml-auto rounded px-1.5 py-0.5 font-mono text-[10px]"
                    style={{
                      background: 'var(--bg-surface)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {edge.label}
                  </span>
                )}
                {edge.animated && (
                  <span
                    className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                    style={{
                      background: 'var(--accent-soft)',
                      color: 'var(--accent-amber)',
                    }}
                  >
                    async
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
