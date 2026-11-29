import type { ArchNodeKind, FlowArchEdge, FlowArchNode, LayoutDirection } from '../../core/types';
import { layoutFlowArchitecture } from '../flow-canvas/layout';
import { exportFlowToMermaid } from '../flow-canvas/toMermaid';
import { generateHeuristicDiagram, inferArchNodeKind } from './heuristics';
import type { AiSamplePreset, DiagramGenerationResult } from './types';

export const AI_SAMPLE_PRESETS: readonly AiSamplePreset[] = [
  {
    id: 'microservices-flow', label: 'E-commerce microservices', kind: 'architecture-flow',
    description: 'Follow an order across an API gateway, services, storage, and asynchronous notifications.',
    input: [
      'Web Client (React / HTTPS) -> API Gateway (Kong / TLS)',
      'API Gateway -[gRPC]-> Auth Service (Go)',
      'Auth Service -> Redis: Session lookup',
      'API Gateway -- "REST" --> Order Service (Node.js)',
      'Order Service -> PostgreSQL: Transactions',
      'Order Service -->|async order events| Kafka',
      'Kafka -.-> Notification Worker: Event stream',
      'Order Service -> Stripe API: Payment authorization',
    ].join('\n'),
  },
  {
    id: 'typescript-domain', label: 'TypeScript order domain', kind: 'typescript-types',
    description: 'Explore inheritance and references across workspace, order, and payment types.',
    input: [
      'interface Entity { id: string; createdAt: Date }',
      'export interface User extends Entity { email: string; workspace: Workspace }',
      'export interface Workspace extends Entity { name: string; members: User[] }',
      'export type OrderItem = { sku: string; quantity: number; priceCents: number };',
      'export enum PaymentStatus { Pending, Paid, Refunded }',
      'export class Order implements Entity {',
      '  id: string;',
      '  createdAt: Date;',
      '  customer: User;',
      '  items: OrderItem[];',
      '  status: PaymentStatus;',
      '  receipt(): Promise<Order> { return Promise.resolve(this); }',
      '}',
    ].join('\n'),
  },
  {
    id: 'repo-tree', label: 'TypeScript web app', kind: 'directory-tree',
    description: 'Map a web application with routes, UI components, tests, and database migrations.',
    input: [
      'web-workbench/',
      '├── src/',
      '│   ├── routes/',
      '│   │   ├── index.tsx',
      '│   │   └── orders.tsx',
      '│   ├── components/',
      '│   │   ├── OrderCard.tsx',
      '│   │   └── OrderCard.test.tsx',
      '│   └── main.tsx',
      '├── db/',
      '│   └── schema.sql',
      '├── index.html',
      '└── package.json',
    ].join('\n'),
  },
];

const kinds: readonly ArchNodeKind[] = ['client', 'gateway', 'service', 'database', 'redis', 'mq', 'external'];
const fences = /\x60{3}[ \t]*([a-z][\w-]*)[ \t]*\r?\n([\s\S]*?)\x60{3}/gi;
const diagramHeader = /^(?:(?:flowchart|graph)[ \t]+(?:LR|RL|TB|TD|BT)\b|(?:classDiagram|sequenceDiagram|stateDiagram(?:-v2)?|erDiagram|journey|gantt|pie|mindmap|timeline|gitGraph|quadrantChart|requirementDiagram|C4(?:Context|Container|Component|Dynamic|Deployment)|sankey-beta|xychart-beta|block-beta|architecture-beta|packet-beta|kanban|radar-beta|treemap-beta|zenuml)(?=\s|$))/;
const flowHeader = /^(?:flowchart|graph)[ \t]+(LR|RL|TB|TD|BT)\b/;

export function buildDiagramSystemPrompt(): string {
  return [
    'Turn the engineering input into a valid Mermaid v11 diagram. Put the complete diagram in a \x60\x60\x60mermaid block.',
    'Also include an optional \x60\x60\x60json block with { title, summary, nodes, edges } for an editable flow graph.',
    'Each node has { id, label, kind, subtitle? }; kind must be one of: ' + kinds.join(', ') + '.',
    'Each edge has { source, target, label?, animated? }. Use unique node IDs and reference them in the edges.',
    'Prefer a simple diagram with short labels. Do not add click handlers or Mermaid configuration directives.',
  ].join('\n');
}

interface Graph {
  title?: string;
  summary?: string;
  nodes: FlowArchNode[];
  edges: FlowArchEdge[];
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function clean(value: unknown): string | undefined {
  return typeof value === 'string' ? value.trim() || undefined : undefined;
}

function graphNode(id: string, label: string, kind?: ArchNodeKind, subtitle?: string): FlowArchNode {
  return { id, type: 'archNode', position: { x: 0, y: 0 },
    data: { label, kind: kind ?? inferArchNodeKind(label), ...(subtitle ? { subtitle } : {}) } };
}

function readGraph(raw: string): Graph | undefined {
  let payload: Record<string, unknown> | undefined;
  try { payload = record(JSON.parse(raw)); } catch { return; }
  if (!Array.isArray(payload?.nodes)) return;
  const nodes = new Map<string, FlowArchNode>();
  for (const item of payload.nodes) {
    const node = record(item);
    const data = record(node?.data) ?? node;
    const id = clean(node?.id);
    const label = clean(data?.label);
    if (!id || !label || nodes.has(id)) continue;
    const kind = kinds.find(kind => kind === data?.kind);
    nodes.set(id, graphNode(id, label, kind, clean(data?.subtitle)));
  }
  if (!nodes.size) return;
  const edges: FlowArchEdge[] = [];
  for (const item of Array.isArray(payload.edges) ? payload.edges : []) {
    const edge = record(item);
    const source = clean(edge?.source);
    const target = clean(edge?.target);
    if (!source || !target || !nodes.has(source) || !nodes.has(target)) continue;
    const label = clean(edge?.label);
    edges.push({ id: 'ai_edge_' + edges.length, source, target, ...(label ? { label } : {}),
      ...(typeof edge?.animated === 'boolean' ? { animated: edge.animated } : {}) });
  }
  return { title: clean(payload.title), summary: clean(payload.summary), nodes: [...nodes.values()], edges };
}

// This recovers the common flowchart subset; the original Mermaid remains the source for rendering.
const definition = /^([A-Za-z0-9_][\w-]*?)(?=\s|[\[({]|-\.->|-->|==>|---|$)/;
const shape = /^(\(\(\(|\[\[|\[\(|\(\[|\(\(|\{\{|\[|\(|\{)/;
const closers: Record<string, string> = {
  '(((': ')))', '[[': ']]', '[(': ')]', '([': '])', '((': '))', '{{': '}}', '[': ']', '(': ')', '{': '}',
};
const link = /^(?:--\s*"([^"]*)"\s*-->|-\.(?!->)\s*(.*?)\s*\.->|(-\.->|-->|==>|---))(?:\s*\|("[^"]*"|[^|]*)\|)?/;
const ignored = /^(?:%%|(?:end|subgraph|style|classDef|class|click|linkStyle|direction)\b(?![\[({]))/;

function readFlowNode(text: string) {
  const id = definition.exec(text)?.[1];
  if (!id) return;
  let rest = text.slice(id.length);
  const opening = shape.exec(rest)?.[0];
  let label: string | undefined;
  if (opening) {
    rest = rest.slice(opening.length).trimStart();
    const closing = closers[opening];
    const quoteEnd = rest.startsWith('"') ? rest.indexOf('"', 1) : -1;
    const end = rest.indexOf(closing, quoteEnd + 1);
    if (end < 0) return;
    label = rest.slice(0, end).trim().replace(/^"|"$/g, '');
    rest = rest.slice(end + closing.length);
  }
  return { id, label, rest: rest.trimStart() };
}

function recoverFlow(mermaid: string): Graph | undefined {
  const header = flowHeader.exec(mermaid);
  if (!header) return;
  const nodes = new Map<string, FlowArchNode>();
  const edges: FlowArchEdge[] = [];
  function remember(id: string, text?: string) {
    if (!text && nodes.has(id)) return;
    const [label, ...details] = (text ?? id).replace(/&quot;/g, '"').split(/<br\s*\/?>/i);
    nodes.set(id, graphNode(id, label || id, undefined, details.join(' ') || undefined));
  }
  // Do not split semicolons inside quoted labels or in Mermaid entity markers.
  const statements = mermaid.slice(header[0].length).match(/(?:"[^"]*"|#[\w]+;|[^";\r\n])+/g) ?? [];
  for (const raw of statements) {
    const statement = raw.trim();
    if (!statement || ignored.test(statement)) continue;
    const first = readFlowNode(statement);
    if (!first) continue;
    let source = first.id;
    let rest = first.rest;
    if (rest && !link.test(rest)) continue;
    remember(source, first.label);
    while (rest) {
      const arrow = link.exec(rest);
      if (!arrow) break;
      const target = readFlowNode(rest.slice(arrow[0].length).trimStart());
      if (!target) break;
      remember(target.id, target.label);
      const label = clean((arrow[1] ?? arrow[2] ?? arrow[4])?.replace(/^"|"$/g, ''));
      const animated = arrow[2] !== undefined || arrow[3] === '-.->' || /\b(async|event|queue|stream|webhook)\w*\b/i.test(label ?? '');
      edges.push({ id: 'ai_edge_' + edges.length, source, target: target.id, label, animated });
      source = target.id;
      rest = target.rest;
    }
  }
  return nodes.size ? { nodes: [...nodes.values()], edges } : undefined;
}

function extractMermaid(raw: string): string | undefined {
  const code = raw.trim();
  const header = code.replace(/^(?:---\r?\n[\s\S]*?\r?\n---\s*|%%[^\r\n]*(?:\r?\n|$)\s*)+/, '');
  return diagramHeader.test(header) ? code : undefined;
}

export function parseAiCompletionResponse(rawContent: string, fallbackInput?: string): DiagramGenerationResult {
  const blocks = [...rawContent.matchAll(fences)];
  const mermaid = blocks.filter(block => block[1].toLowerCase() === 'mermaid')
    .map(block => extractMermaid(block[2])).find(Boolean)
    ?? extractMermaid(rawContent.replace(fences, ''));
  const warnings: string[] = [];
  let graph = blocks.filter(block => block[1].toLowerCase() === 'json')
    .map(block => readGraph(block[2])).find(Boolean) ?? readGraph(rawContent);
  if (!mermaid && !graph) throw new Error('The AI response did not contain a Mermaid diagram or a valid flow graph.');
  if (!graph && mermaid) {
    graph = recoverFlow(mermaid);
    if (graph) warnings.push('The Flow Canvas graph was reconstructed from Mermaid.');
    else if (fallbackInput?.trim()) {
      const fallback = generateHeuristicDiagram(fallbackInput);
      graph = { nodes: fallback.nodes, edges: fallback.edges };
      warnings.push('The Flow Canvas graph was synthesized from your original input.', ...fallback.warnings);
    } else {
      warnings.push('This Mermaid diagram could not be converted to a Flow Canvas graph.');
    }
  }
  const { nodes = [], edges = [], title, summary } = graph ?? {};
  const direction: LayoutDirection = /^(?:flowchart|graph)\s+(?:TB|TD|BT)\b/.test(mermaid ?? '') ? 'TB' : 'LR';
  return {
    source: 'openai', detectedKind: 'ai-generated', title: title ?? 'AI-generated diagram',
    summary: summary ?? (nodes.length + ' components and ' + edges.length + ' connections.'),
    mermaidCode: mermaid ?? exportFlowToMermaid(nodes, edges, { direction }),
    nodes: layoutFlowArchitecture(nodes, edges, { direction }), edges, warnings,
  };
}
