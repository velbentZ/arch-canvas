import type { ArchNodeKind, FlowArchEdge, FlowArchNode, LayoutDirection } from '../../core/types';
import { layoutFlowArchitecture } from '../flow-canvas/layout';
import { exportFlowToMermaid, sanitizeMermaidId } from '../flow-canvas/toMermaid';
import { parseTypeScriptDefinitions, hasTypeScriptDeclarations } from './typescriptDiagram';
import type { DetectedInputKind, DiagramGenerationResult, HeuristicInputKind } from './types';

export { parseTypeScriptDefinitions };

const kindPatterns: readonly [ArchNodeKind, RegExp][] = [
  ['redis', /\b(redis|cache|memcached|valkey|session)\b/],
  ['mq', /\b(kafka|rabbit\s?mq|sqs|nats|queue|mq|event\s?bus|broker|pub\s?sub)\b/],
  ['gateway', /\b(gateway|nginx|envoy|cdn|alb|bff|ingress|proxy)\b/],
  ['database', /\b(postgre?s(?:ql)?|my\s?sql|mongo(?:\s?db)?|sqlite|dynamo(?:\s?db)?|click\s?house|s3|database|db|storage|warehouse)\b/],
  ['external', /\b(stripe|auth0|oauth|open\s?ai|llm|twilio|external|saas|webhook|git\s?hub)\b/],
  ['client', /\b(web|mobile|spa|cli|browser|client|frontend)\b/],
];

export function inferArchNodeKind(label: string): ArchNodeKind {
  const plain = label.replace(/[_-]/g, ' ');
  const words = plain.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2');
  const normalized = (plain + ' ' + words).toLowerCase();
  return kindPatterns.find(([, pattern]) => pattern.test(normalized))?.[0] ?? 'service';
}

const branchPrefix = /^([ │|	]*?)(?:[├└]──|[|\x60]--)\s*/;
const fileExtension = /\.[a-z\d][a-z\d_-]*$/i;
const arrowPattern = /-\[([^\]\r\n]*)\]->|--\s*"([^"]*)"\s*-->|(-\.->|\.\.>|-->|==>|=>|->|→)(?:\s*\|([^|]*)\|)?/g;

export function detectHeuristicInputKind(input: string): DetectedInputKind {
  const lines = input.split(/\r?\n/);
  if (lines.some(line => branchPrefix.test(line) || /^\s*│/.test(line))) return 'directory-tree';
  if (hasTypeScriptDeclarations(input)) return 'typescript-types';
  if (!input.match(arrowPattern) && lines.some(line => /^\s+\S/.test(line))
    && lines.some(line => /\/$/.test(line.trim()) || fileExtension.test(line.trim()))) {
    return 'directory-tree';
  }
  return 'architecture-flow';
}

function makeNode(id: string, label: string, kind: ArchNodeKind, subtitle?: string): FlowArchNode {
  return { id, type: 'archNode', position: { x: 0, y: 0 }, data: { label, kind, ...(subtitle ? { subtitle } : {}) } };
}

function flowResult(
  detectedKind: DetectedInputKind, title: string, nodes: FlowArchNode[], edges: FlowArchEdge[],
  direction: LayoutDirection, warnings: string[],
): DiagramGenerationResult {
  return {
    source: 'heuristic', detectedKind, title, warnings, edges,
    nodes: layoutFlowArchitecture(nodes, edges, { direction }),
    summary: String(nodes.length) + ' components and ' + String(edges.length) + ' connections.',
    mermaidCode: exportFlowToMermaid(nodes, edges, { direction, includeSubtitles: direction === 'LR' }),
  };
}

function getTreeEntry(line: string) {
  const branch = branchPrefix.exec(line);
  const width = (prefix: string) => prefix.replace(/\t/g, '    ').length;
  if (branch) return { depth: width(branch[1]), label: line.slice(branch[0].length).trim() };
  const prefix = /^[ │|\t]*/.exec(line)?.[0] ?? '';
  const label = line.slice(prefix.length).trim();
  return /^[│|]+$/.test(label) || /^\d+ director(?:y|ies)(?:,\s+\d+ files?)?$/.test(label)
    ? { depth: 0, label: '' } : { depth: width(prefix), label };
}

export function parseDirectoryTree(input: string): DiagramGenerationResult {
  const lines = input.split(/\r?\n/).map(getTreeEntry).filter(entry => entry.label);
  // A normal tree starts with an unmarked root, and its top-level branches use column zero.
  const firstLine = input.split(/\r?\n/).find(line => getTreeEntry(line).label);
  if (lines[0] && firstLine && !branchPrefix.test(firstLine)) lines[0].depth = -1;
  const nodes: FlowArchNode[] = [];
  const edges: FlowArchEdge[] = [];
  const parents: { depth: number; id: string }[] = [];
  const ids = new Set<string>();
  const limit = 60;
  for (let index = 0; index < Math.min(lines.length, limit); index++) {
    const { depth, label } = lines[index];
    while (parents.length && parents[parents.length - 1].depth >= depth) parents.pop();
    const parent = parents[parents.length - 1];
    const id = sanitizeMermaidId('file_' + label, ids);
    const extension = label.match(fileExtension)?.[0].toLowerCase();
    const directory = label.endsWith('/') || (lines[index + 1]?.depth ?? -1) > depth;
    const kind = directory ? (parent ? 'service' : 'gateway')
      : /^\.(json|ya?ml|sql|db)$/.test(extension ?? '') ? 'database'
        : /\.(test|spec)\./i.test(label) || /^\.(tsx|html|css)$/.test(extension ?? '') ? 'client' : 'service';
    nodes.push(makeNode(id, label, kind, directory ? 'Directory' : extension ?? 'File'));
    if (parent) edges.push({ id: 'tree_' + index, source: parent.id, target: id });
    parents.push({ depth, id });
  }
  const warnings = lines.length > limit ? ['Directory tree truncated to 60 nodes.'] : [];
  return flowResult('directory-tree', 'Directory tree', nodes, edges, 'TB', warnings);
}

function flowNodeText(text: string) {
  const clean = text.trim().replace(/^(?:[-*•]|\d+[.)])\s+/, '');
  const subtitle = /^(.+?)\s+\((.*)\)$/.exec(clean);
  return { label: (subtitle?.[1] ?? clean).trim(), subtitle: subtitle?.[2].trim() };
}

export function parseArchitectureFlow(input: string): DiagramGenerationResult {
  const nodes: FlowArchNode[] = [];
  const edges: FlowArchEdge[] = [];
  const warnings: string[] = [];
  const ids = new Set<string>();
  const byLabel = new Map<string, FlowArchNode>();
  const singles: string[] = [];
  function addNode(text: string): string | undefined {
    const { label, subtitle } = flowNodeText(text);
    if (!label) return;
    const key = label.toLowerCase().replace(/\s+/g, ' ');
    const existing = byLabel.get(key);
    if (existing) {
      if (subtitle && !existing.data.subtitle) existing.data.subtitle = subtitle;
      return existing.id;
    }
    const node = makeNode(sanitizeMermaidId('node_' + label, ids), label, inferArchNodeKind(label), subtitle);
    byLabel.set(key, node);
    nodes.push(node);
    return node.id;
  }
  function addEdge(source?: string, target?: string, label?: string, dotted = false) {
    if (!source || !target) return;
    const annotation = label?.trim().replace(/^"|"$/g, '') || undefined;
    const animated = dotted || /\b(async|event|queue|stream|webhook)\w*\b/i.test(annotation ?? '');
    edges.push({ id: 'flow_' + edges.length, source, target, label: annotation, animated });
  }
  for (const line of input.split(/\r?\n/).filter(line => line.trim())) {
    // Protect arrows inside parenthetical subtitles while retaining string offsets.
    const scan = line.replace(/\([^()]*\)/g, part => ' '.repeat(part.length));
    const arrows = Array.from(scan.matchAll(arrowPattern));
    if (!arrows.length) {
      const node = addNode(line);
      if (node && !singles.includes(node)) singles.push(node);
      continue;
    }
    let source = addNode(line.slice(0, arrows[0].index));
    for (const [index, arrow] of arrows.entries()) {
      const start = arrow.index + arrow[0].length;
      const end = arrows[index + 1]?.index ?? line.length;
      const segment = line.slice(start, end);
      const colon = index === arrows.length - 1
        ? scan.slice(start, end).search(/:(?![\/\d])/) : -1;
      const inline = /-\[([^\]]*)\]->|--\s*"([^"]*)"\s*-->|[|]([^|]*)[|]/.exec(line.slice(arrow.index, start));
      const target = addNode(colon < 0 ? segment : segment.slice(0, colon));
      addEdge(source, target, inline?.[1] ?? inline?.[2] ?? inline?.[3]
        ?? (colon < 0 ? undefined : segment.slice(colon + 1)), arrow[3] === '-.->' || arrow[3] === '..>');
      source = target;
    }
  }
  if (!edges.length && singles.length > 1) {
    singles.slice(1).forEach((target, index) => addEdge(singles[index], target));
    warnings.push('No arrows were found; components were chained in input order.');
  }
  return flowResult('architecture-flow', 'Architecture flow', nodes, edges, 'LR', warnings);
}

export function generateHeuristicDiagram(input: string, hint: HeuristicInputKind = 'auto'): DiagramGenerationResult {
  if (!input.trim()) throw new Error('Please enter architecture notes, TypeScript types, or a directory tree.');
  // Keep the first tree entry's indentation intact.
  const source = input.replace(/^(?:[ \t]*\r?\n)+/, '').trimEnd();
  const kind = hint === 'auto' ? detectHeuristicInputKind(source) : hint;
  if (kind === 'directory-tree') return parseDirectoryTree(source);
  if (kind === 'typescript-types') return parseTypeScriptDefinitions(source);
  return parseArchitectureFlow(source);
}
