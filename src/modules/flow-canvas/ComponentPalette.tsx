import { GripVertical, Layers, Plus } from 'lucide-react';
import type { DragEvent } from 'react';
import type { ArchNodeKind } from '../../core/types';
import { getArchKindIcon } from './ArchNode';
import { ARCH_CATALOG } from './catalog';

export const ARCH_DRAG_MIME = 'application/archcanvas-node-kind';

interface ComponentPaletteProps {
  onAddNode: (kind: ArchNodeKind) => void;
}

export function ComponentPalette({ onAddNode }: ComponentPaletteProps) {
  const handleDragStart = (event: DragEvent<HTMLButtonElement>, kind: ArchNodeKind) => {
    event.dataTransfer.setData(ARCH_DRAG_MIME, kind);
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <aside
      aria-label="Architecture component palette"
      className="flex h-auto w-full shrink-0 flex-col border-b md:h-full md:w-[228px] md:border-r md:border-b-0"
      style={{
        background: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div
        className="flex items-center gap-2 border-b px-3 py-2.5"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <Layers className="h-3.5 w-3.5" aria-hidden="true" style={{ color: 'var(--accent-primary)' }} />
        <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
          Components
        </span>
        <span className="ml-auto text-[10px]" style={{ color: 'var(--text-muted)' }}>
          Drag or click
        </span>
      </div>

      <div className="ac-scroll flex flex-row gap-1.5 overflow-x-auto p-2.5 md:flex-1 md:flex-col md:overflow-y-auto">
        {ARCH_CATALOG.map((item) => {
          const Icon = getArchKindIcon(item.kind);
          return (
            <button
              key={item.kind}
              type="button"
              draggable
              onDragStart={(e) => handleDragStart(e, item.kind)}
              onClick={() => onAddNode(item.kind)}
              title={`${item.label} — ${item.description}`}
              className="group flex shrink-0 items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                outlineColor: 'var(--ring-accent)',
              }}
            >
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                style={{
                  background: `color-mix(in srgb, ${item.accent} 14%, var(--bg-surface))`,
                  color: item.accent,
                }}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </span>

              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {item.label}
                </span>
                <span className="hidden truncate text-[10px] md:block" style={{ color: 'var(--text-muted)' }}>
                  {item.defaultSubtitle}
                </span>
              </span>

              <span className="hidden items-center md:flex" style={{ color: 'var(--text-muted)' }}>
                <Plus className="h-3.5 w-3.5 group-hover:hidden" aria-hidden="true" />
                <GripVertical className="hidden h-3.5 w-3.5 group-hover:block" aria-hidden="true" />
              </span>
            </button>
          );
        })}
      </div>

      <div
        className="hidden border-t px-3 py-2 text-[11px] leading-relaxed md:block"
        style={{
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        Drag blocks onto canvas or click to insert. Connect handles to wire services.
      </div>
    </aside>
  );
}
