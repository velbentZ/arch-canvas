import { dump, load, YAMLException } from 'js-yaml';
import { computeNodeDimensions } from './layout';
import type {
  DataFormat,
  JsonGraphEdgeData,
  JsonGraphNodeData,
  JsonNodeRow,
  JsonParseDiagnostic,
  JsonParseResult,
  JsonValueKind,
} from './types';

const MAX_SOURCE_LENGTH = 1_000_000;
const MAX_NODES = 2_000;
const MAX_ROWS = 20_000;
const MAX_GRAPH_DEPTH = 128;
const MAX_EXPANDED_LENGTH = 4_000_000;

type Container = Record<string, unknown> | unknown[];
type TextResult = { ok: true; text: string } | { ok: false; error: JsonParseDiagnostic };

export function buildJsonPath(parentPath: string, key: string | number): string {
  if (typeof key === 'number') return `${parentPath}[${key}]`;
  if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key)) return `${parentPath}.${key}`;
  return `${parentPath}[${JSON.stringify(key)}]`;
}

export function detectFormat(source: string): DataFormat {
  const trimmed = source.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return 'json';
  try {
    JSON.parse(trimmed);
    return 'json';
  } catch {
    return 'yaml';
  }
}

function diagnostic(error: unknown, source: string, format: DataFormat): JsonParseDiagnostic {
  if (error instanceof YAMLException) {
    const message = error.reason || error.message;
    if (!error.mark) return { message };
    return { message, line: error.mark.line + 1, column: error.mark.column + 1 };
  }

  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof RangeError && /call stack|recursion/i.test(message)) {
    return { message: 'Document is too deeply nested to parse.' };
  }
  if (format !== 'json' || !(error instanceof SyntaxError)) return { message };

  const coordinates = /\bline (\d+)\s*,?\s*column (\d+)\)?\s*$/i.exec(message);
  if (coordinates) return { message, line: Number(coordinates[1]), column: Number(coordinates[2]) };

  const offset = /\bposition (\d+)\s*$/i.exec(message);
  const position = offset ? Number(offset[1]) : /^unexpected end/i.test(message) ? source.length : null;
  if (position === null) return { message };
  const lines = source.slice(0, position).split(/\r\n|\r|\n/);
  return { message, line: lines.length, column: lines[lines.length - 1].length + 1 };
}

function isContainer(value: unknown): value is Container {
  return value !== null && typeof value === 'object' && !(value instanceof Date);
}

function describeValue(value: unknown): Pick<JsonNodeRow, 'valueKind' | 'valuePreview'> {
  if (Array.isArray(value)) {
    return { valueKind: 'array', valuePreview: `[${value.length} ${value.length === 1 ? 'item' : 'items'}]` };
  }
  if (isContainer(value)) {
    const count = Object.keys(value).length;
    return { valueKind: 'object', valuePreview: `{${count} ${count === 1 ? 'key' : 'keys'}}` };
  }
  if (value === null) return { valueKind: 'null', valuePreview: 'null' };
  if (value instanceof Date) return { valueKind: 'string', valuePreview: value.toISOString() };
  if (typeof value === 'string') return { valueKind: 'string', valuePreview: JSON.stringify(value) };
  const valueKind: JsonValueKind = typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : 'string';
  return { valueKind, valuePreview: String(value) };
}

function buildGraph(value: unknown) {
  const nodes: JsonGraphNodeData[] = [];
  const edges: JsonGraphEdgeData[] = [];
  // Track only ancestors, so aliases may appear at multiple independent paths.
  const ancestors = new Set<Container>();
  let maxDepth = 0;
  let rowCount = 0;
  let expandedLength = 0;

  function addRow(rows: JsonNodeRow[], row: JsonNodeRow) {
    rowCount += 1;
    expandedLength += row.jsonPath.length + row.valuePreview.length;
    if (rowCount > MAX_ROWS || expandedLength > MAX_EXPANDED_LENGTH) {
      throw new Error('Document is too large to visualize.');
    }
    rows.push(row);
  }

  function visit(current: unknown, id: string, jsonPath: string, title: string, depth: number) {
    if (depth > MAX_GRAPH_DEPTH) throw new Error('Document is too deeply nested to visualize.');
    if (nodes.length >= MAX_NODES) throw new Error('Document is too large to visualize.');

    const container = isContainer(current) ? current : null;
    const rows: JsonNodeRow[] = [];
    const node: JsonGraphNodeData = {
      id,
      title,
      jsonPath,
      rows,
      kind: container ? (Array.isArray(container) ? 'array' : 'object') : 'primitive',
      childCount: 0,
      hiddenDescendantCount: 0,
      isCollapsed: false,
      isMatch: false,
      isActiveMatch: false,
      width: 0,
      height: 0,
    };
    nodes.push(node);
    maxDepth = Math.max(maxDepth, depth);

    if (container) {
      if (ancestors.has(container)) throw new Error(`Circular reference at ${jsonPath}.`);
      ancestors.add(container);

      const entries = Array.isArray(container) ? container.entries() : Object.entries(container);
      for (const [key, child] of entries) {
        const label = typeof key === 'number' ? `[${key}]` : key;
        const path = buildJsonPath(jsonPath, key);
        const row = { key: label, jsonPath: path, ...describeValue(child) };
        if (isContainer(child)) {
          const childNodeId = `node-${path}`;
          addRow(rows, { ...row, childNodeId });
          edges.push({ id: `edge-${path}`, source: id, target: childNodeId, label });
          node.childCount += 1;
          visit(child, childNodeId, path, label, depth + 1);
        } else {
          addRow(rows, row);
        }
      }
      ancestors.delete(container);
    } else {
      addRow(rows, { key: 'value', jsonPath, ...describeValue(current) });
    }
    Object.assign(node, computeNodeDimensions(node));
  }

  visit(value, 'node-root', '$', 'root', 0);
  return { nodes, edges, stats: { nodeCount: nodes.length, edgeCount: edges.length, maxDepth } };
}

export function parseDataToGraph(source: string, preferredFormat?: DataFormat): JsonParseResult {
  if (source.length > MAX_SOURCE_LENGTH) {
    const first = source.trimStart()[0];
    const format = preferredFormat ?? (first === '{' || first === '[' ? 'json' : 'yaml');
    return { ok: false, format, error: { message: 'Source is too large to parse.' } };
  }

  const format = preferredFormat ?? detectFormat(source);
  if (!source.trim()) return { ok: false, format, error: { message: 'Source is empty.' } };

  try {
    const value: unknown = format === 'json' ? JSON.parse(source) : load(source);
    const onlyComments = format === 'yaml' && value === null && source.split(/\r\n?|\n/).every((line) => {
      const content = line.trim();
      return !content || content.startsWith('#');
    });
    if (value === undefined || onlyComments) {
      return { ok: false, format, error: { message: 'Document contains no data.' } };
    }
    return { ok: true, format, value, ...buildGraph(value) };
  } catch (error) {
    return { ok: false, format, error: diagnostic(error, source, format) };
  }
}

function rewriteSource(source: string, targetFormat: DataFormat, inputFormat?: DataFormat): TextResult {
  const parsed = parseDataToGraph(source, inputFormat);
  if (!parsed.ok) return { ok: false, error: parsed.error };

  try {
    if (targetFormat === 'json') return { ok: true, text: JSON.stringify(parsed.value, null, 2) };

    const yaml = dump(parsed.value, { indent: 2 });
    // Keep scalar and empty collection output detectable as YAML in the editor.
    return { ok: true, text: detectFormat(yaml) === 'yaml' ? yaml : `---\n${yaml}` };
  } catch (error) {
    return { ok: false, error: diagnostic(error, source, targetFormat) };
  }
}

export function convertFormat(source: string, targetFormat: DataFormat): TextResult {
  return rewriteSource(source, targetFormat);
}

export function formatSource(source: string, format: DataFormat): TextResult {
  return rewriteSource(source, format, format);
}
