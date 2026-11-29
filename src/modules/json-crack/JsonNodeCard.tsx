import { Handle, Position, type NodeProps } from '@xyflow/react';
import { ChevronDown, ChevronRight, Copy } from 'lucide-react';
import { createContext, memo, useContext } from 'react';
import type { LayoutDirection } from '../../core/types';
import type { JsonGraphNodeData, JsonValueKind } from './types';

export interface JsonNodeCallbacks {
  direction: LayoutDirection;
  onToggleCollapse: (nodeId: string) => void;
  onCopyPath: (jsonPath: string) => void;
}

export const JsonNodeCallbacksContext = createContext<JsonNodeCallbacks>({
  direction: 'LR',
  onToggleCollapse: () => {},
  onCopyPath: () => {},
});

const KIND_COLOR: Record<JsonValueKind, string> = {
  string: 'var(--accent-cyan)',
  number: 'var(--accent-amber)',
  boolean: 'var(--accent-emerald)',
  null: 'var(--accent-rose)',
  object: 'var(--accent-violet)',
  array: 'var(--accent-primary)',
};

function JsonNodeCardInner({ data }: NodeProps) {
  const nodeData = data as JsonGraphNodeData;
  const { direction, onToggleCollapse, onCopyPath } = useContext(JsonNodeCallbacksContext);

  const targetPosition = direction === 'LR' ? Position.Left : Position.Top;
  const sourcePosition = direction === 'LR' ? Position.Right : Position.Bottom;

  const badge =
    nodeData.kind === 'array' ? '[]' : nodeData.kind === 'object' ? '{}' : 'val';

  const borderColor = nodeData.isActiveMatch
    ? 'var(--accent-amber)'
    : nodeData.isMatch
      ? 'var(--accent-primary)'
      : 'var(--border-strong)';

  const boxShadow = nodeData.isActiveMatch
    ? '0 0 0 3px color-mix(in srgb, var(--accent-amber) 32%, transparent), var(--shadow-md)'
    : nodeData.isMatch
      ? '0 0 0 2px color-mix(in srgb, var(--accent-primary) 26%, transparent), var(--shadow-sm)'
      : 'var(--shadow-sm)';

  return (
    <div
      className="group relative overflow-hidden rounded-xl border text-xs transition-shadow"
      style={{
        width: nodeData.width,
        minHeight: nodeData.height,
        background: 'var(--bg-surface)',
        borderColor,
        boxShadow,
        fontFamily: 'var(--font-mono)',
      }}
    >
      <Handle
        type="target"
        position={targetPosition}
        className="!h-2 !w-2 !border-0"
        style={{ background: 'var(--accent-primary)' }}
      />

      {/* Node Header */}
      <div
        className="flex items-center justify-between gap-2 border-b px-2.5 py-1.5"
        style={{
          background: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCopyPath(nodeData.jsonPath);
          }}
          title={`Copy JSONPath: ${nodeData.jsonPath}`}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left transition-opacity hover:opacity-80"
        >
          <span
            className="shrink-0 rounded px-1 py-0.5 text-[10px] font-bold"
            style={{
              background: 'var(--accent-soft)',
              color: 'var(--accent-primary)',
            }}
          >
            {badge}
          </span>
          <span
            className="truncate text-[11px] font-semibold"
            style={{ color: 'var(--text-primary)' }}
          >
            {nodeData.title}
          </span>
          <Copy
            className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-60"
            style={{ color: 'var(--text-secondary)' }}
          />
        </button>

        {nodeData.childCount > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(nodeData.id);
            }}
            aria-label={nodeData.isCollapsed ? `Expand ${nodeData.title}` : `Collapse ${nodeData.title}`}
            title={nodeData.isCollapsed ? 'Expand subtree' : 'Collapse subtree'}
            className="flex shrink-0 items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[10px] font-medium transition-colors hover:opacity-90"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            {nodeData.isCollapsed ? (
              <>
                <ChevronRight className="h-3 w-3" />
                <span>+{nodeData.hiddenDescendantCount}</span>
              </>
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
          </button>
        )}
      </div>

      {/* Key-Value Rows */}
      <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
        {nodeData.rows.length === 0 ? (
          <div className="px-2.5 py-2 text-[11px] italic" style={{ color: 'var(--text-muted)' }}>
            {nodeData.kind === 'array' ? 'Empty array []' : 'Empty object {}'}
          </div>
        ) : (
          nodeData.rows.map((row) => (
            <button
              key={`${row.jsonPath}-${row.key}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCopyPath(row.jsonPath);
              }}
              title={`Click to copy JSONPath: ${row.jsonPath}`}
              className="flex w-full items-center justify-between gap-2 px-2.5 py-1 text-left text-[11px] transition-colors hover:bg-black/5 dark:hover:bg-white/5"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span
                className="max-w-[46%] shrink-0 truncate font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                {row.key}
              </span>
              <span
                className="truncate text-right font-medium"
                style={{ color: KIND_COLOR[row.valueKind] }}
              >
                {row.valuePreview}
              </span>
            </button>
          ))
        )}
      </div>

      <Handle
        type="source"
        position={sourcePosition}
        className="!h-2 !w-2 !border-0"
        style={{ background: 'var(--accent-cyan)' }}
      />
    </div>
  );
}

export const JsonNodeCard = memo(JsonNodeCardInner);
