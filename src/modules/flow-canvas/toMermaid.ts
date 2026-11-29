import type { ArchNodeKind, FlowArchEdge, FlowArchNode, LayoutDirection } from '../../core/types';

export interface ToMermaidOptions {
  direction?: LayoutDirection;
  includeSubtitles?: boolean;
}

const RESERVED_IDS = new Set([
  'end', 'subgraph', 'graph', 'flowchart', 'style', 'class', 'classdef', 'click',
  'linkstyle', 'direction', 'href', 'call',
]);

export function sanitizeMermaidId(rawId: string, usedIds: Set<string>): string {
  const clean = rawId.replace(/[^A-Za-z0-9_]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  const base = !clean || /^\d/.test(clean) || RESERVED_IDS.has(clean.toLowerCase()) ? `n_${clean}` : clean;
  let id = base;
  for (let suffix = 2; usedIds.has(id); suffix++) id = `${base}_${suffix}`;
  usedIds.add(id);
  return id;
}

export function escapeMermaidLabel(text: string): string {
  // Mermaid's numeric entity syntax is #NN; (its renderer supplies the ampersand).
  return text
    .replace(/#/g, '#35;')
    .replace(/`/g, '#96;')
    .replace(/"/g, '&quot;')
    // Prevent Mermaid's preprocessor from interpreting label text as a directive.
    .replace(/%%\{/g, '#37;%{')
    .replace(/\r\n|[\r\n\u2028\u2029]/g, ' ');
}

const NODE_SHAPES: Record<ArchNodeKind, readonly [string, string]> = {
  client: ['([', '])'],
  external: ['([', '])'],
  gateway: ['[[', ']]'],
  service: ['[', ']'],
  database: ['[(', ')]'],
  redis: ['{{', '}}'],
  mq: ['{{', '}}'],
};

export function formatArchNodeMermaid(mermaidId: string, label: string, kind: ArchNodeKind): string {
  const [open, close] = NODE_SHAPES[kind];
  return `${mermaidId}${open}"${label}"${close}`;
}

export function exportFlowToMermaid(
  nodes: readonly FlowArchNode[],
  edges: readonly FlowArchEdge[],
  { direction = 'LR', includeSubtitles = true }: ToMermaidOptions = {},
): string {
  const header = `flowchart ${direction}`;
  if (nodes.length === 0) return `${header}\n    Empty["Add nodes to generate Mermaid diagram"]`;

  const lines = [header];
  const ids = new Map<string, string>();
  const usedIds = new Set<string>();
  for (const { id, data } of nodes) {
    const mermaidId = sanitizeMermaidId(id, usedIds);
    ids.set(id, mermaidId);
    const subtitle = includeSubtitles ? data.subtitle?.trim() : undefined;
    const title = escapeMermaidLabel(data.label);
    const label = subtitle ? `${title}<br/>${escapeMermaidLabel(subtitle)}` : title || ' ';
    lines.push(`    ${formatArchNodeMermaid(mermaidId, label, data.kind)}`);
  }

  for (const edge of edges) {
    const source = ids.get(edge.source);
    const target = ids.get(edge.target);
    if (source === undefined || target === undefined) continue;
    const arrow = edge.animated ? '-.->' : '-->';
    const label = edge.label?.trim();
    const annotation = label ? `|"${escapeMermaidLabel(label)}"|` : '';
    lines.push(`    ${source} ${arrow}${annotation} ${target}`);
  }

  return lines.join('\n');
}
