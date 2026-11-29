import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import {
  Cpu,
  Database,
  Globe,
  MessageSquare,
  Monitor,
  Shield,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { createContext, memo, useContext } from 'react';
import type { ArchNodeKind, FlowArchNodeData, LayoutDirection } from '../../core/types';
import { ARCH_CATALOG_BY_KIND } from './catalog';

export const FlowDirectionContext = createContext<LayoutDirection>('LR');

const KIND_ICONS: Record<ArchNodeKind, LucideIcon> = {
  client: Monitor,
  gateway: Shield,
  service: Cpu,
  database: Database,
  redis: Zap,
  mq: MessageSquare,
  external: Globe,
};

export function getArchKindIcon(kind: ArchNodeKind): LucideIcon {
  return KIND_ICONS[kind];
}

export const ArchNode = memo(function ArchNode({
  data,
  selected,
}: NodeProps<Node<FlowArchNodeData>>) {
  const direction = useContext(FlowDirectionContext);
  const catalog = ARCH_CATALOG_BY_KIND[data.kind] ?? ARCH_CATALOG_BY_KIND.service;
  const Icon = KIND_ICONS[data.kind] ?? Cpu;
  const accent = data.accent ?? catalog.accent;

  const targetPos = direction === 'LR' ? Position.Left : Position.Top;
  const sourcePos = direction === 'LR' ? Position.Right : Position.Bottom;

  return (
    <div
      className="min-w-[196px] max-w-[250px] overflow-hidden rounded-xl border transition-shadow"
      style={{
        background: 'var(--bg-surface)',
        borderColor: selected ? accent : 'var(--border-strong)',
        boxShadow: selected
          ? `0 0 0 2px ${accent}, var(--shadow-md)`
          : 'var(--shadow-sm)',
      }}
    >
      <Handle
        type="target"
        position={targetPos}
        style={{
          width: 9,
          height: 9,
          background: accent,
          border: '2px solid var(--bg-surface)',
        }}
      />

      {/* Top semantic bar */}
      <div className="h-1 w-full" style={{ background: accent }} />

      <div className="flex items-start gap-2.5 px-3 py-2.5">
        <div
          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
          style={{
            background: `color-mix(in srgb, ${accent} 14%, var(--bg-elevated))`,
            color: accent,
          }}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1.5">
            <span
              className="truncate text-xs font-semibold"
              style={{ color: 'var(--text-primary)' }}
              title={data.label}
            >
              {data.label}
            </span>
            <span
              className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold tracking-wider uppercase"
              style={{
                background: `color-mix(in srgb, ${accent} 14%, var(--bg-elevated))`,
                color: accent,
              }}
            >
              {catalog.shortTag}
            </span>
          </div>

          {data.subtitle && (
            <p
              className="mt-0.5 truncate text-[11px]"
              style={{ color: 'var(--text-secondary)' }}
              title={data.subtitle}
            >
              {data.subtitle}
            </p>
          )}
        </div>
      </div>

      <Handle
        type="source"
        position={sourcePos}
        style={{
          width: 9,
          height: 9,
          background: accent,
          border: '2px solid var(--bg-surface)',
        }}
      />
    </div>
  );
});
