import type { ArchNodeKind, FlowArchNode } from '../../core/types';

export interface ArchCatalogItem {
  kind: ArchNodeKind;
  label: string;
  defaultSubtitle: string;
  shortTag: string;
  accent: string;
  description: string;
}

export const ARCH_CATALOG: readonly ArchCatalogItem[] = [
  {
    kind: 'client',
    label: 'Web / Mobile Client',
    defaultSubtitle: 'Browser / App SPA',
    shortTag: 'CLIENT',
    accent: 'var(--accent-primary)',
    description: 'User-facing frontend, web SPA, mobile app, or CLI.',
  },
  {
    kind: 'gateway',
    label: 'API Gateway',
    defaultSubtitle: 'TLS / Auth / Routing',
    shortTag: 'GATEWAY',
    accent: 'var(--accent-violet)',
    description: 'Edge proxy, load balancer, rate limiter, or ingress.',
  },
  {
    kind: 'service',
    label: 'Microservice',
    defaultSubtitle: 'REST / gRPC API',
    shortTag: 'SERVICE',
    accent: 'var(--accent-cyan)',
    description: 'Stateless domain service, worker, or compute runtime.',
  },
  {
    kind: 'database',
    label: 'Database',
    defaultSubtitle: 'PostgreSQL / Primary',
    shortTag: 'DB',
    accent: 'var(--accent-emerald)',
    description: 'Relational, document, or analytical persistent store.',
  },
  {
    kind: 'redis',
    label: 'Redis Cache',
    defaultSubtitle: 'In-Memory / Sessions',
    shortTag: 'REDIS',
    accent: 'var(--accent-rose)',
    description: 'Low-latency cache, rate-limit counter, or session store.',
  },
  {
    kind: 'mq',
    label: 'Message Queue',
    defaultSubtitle: 'Kafka / RabbitMQ',
    shortTag: 'MQ',
    accent: 'var(--accent-amber)',
    description: 'Async event bus, pub/sub topic, or job queue.',
  },
  {
    kind: 'external',
    label: 'External API',
    defaultSubtitle: 'Third-Party / LLM',
    shortTag: 'EXT',
    accent: 'var(--text-secondary)',
    description: 'External SaaS, payment gateway, OAuth IdP, or LLM API.',
  },
];

export const ARCH_ACCENT_PRESETS: ReadonlyArray<{ id: string; label: string; value?: string; swatch: string }> = [
  { id: 'default', label: 'Kind Default', value: undefined, swatch: 'var(--border-strong)' },
  { id: 'indigo', label: 'Indigo', value: 'var(--accent-primary)', swatch: 'var(--accent-primary)' },
  { id: 'cyan', label: 'Cyan', value: 'var(--accent-cyan)', swatch: 'var(--accent-cyan)' },
  { id: 'emerald', label: 'Emerald', value: 'var(--accent-emerald)', swatch: 'var(--accent-emerald)' },
  { id: 'amber', label: 'Amber', value: 'var(--accent-amber)', swatch: 'var(--accent-amber)' },
  { id: 'rose', label: 'Rose', value: 'var(--accent-rose)', swatch: 'var(--accent-rose)' },
  { id: 'violet', label: 'Violet', value: 'var(--accent-violet)', swatch: 'var(--accent-violet)' },
];

export const ARCH_CATALOG_BY_KIND: Record<ArchNodeKind, ArchCatalogItem> = ARCH_CATALOG.reduce(
  (acc, item) => {
    acc[item.kind] = item;
    return acc;
  },
  {} as Record<ArchNodeKind, ArchCatalogItem>
);

export function createArchNode(
  kind: ArchNodeKind,
  position: { x: number; y: number },
  existingNodes: readonly FlowArchNode[]
): FlowArchNode {
  const meta = ARCH_CATALOG_BY_KIND[kind];
  const existingIds = new Set(existingNodes.map((n) => n.id));
  let index = existingNodes.filter((n) => n.data.kind === kind).length + 1;
  let id = `${kind}-${index}`;
  while (existingIds.has(id)) {
    index += 1;
    id = `${kind}-${index}`;
  }

  return {
    id,
    type: 'archNode',
    position: {
      x: Math.round(position.x),
      y: Math.round(position.y),
    },
    data: {
      label: index > 1 ? `${meta.label} ${index}` : meta.label,
      subtitle: meta.defaultSubtitle,
      kind,
    },
  };
}
