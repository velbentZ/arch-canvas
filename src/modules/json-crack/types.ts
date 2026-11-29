import type { LayoutDirection } from '../../core/types';

export type DataFormat = 'json' | 'yaml';

export type JsonValueKind =
  | 'object'
  | 'array'
  | 'string'
  | 'number'
  | 'boolean'
  | 'null';

export interface JsonNodeRow {
  key: string;
  valuePreview: string;
  valueKind: JsonValueKind;
  jsonPath: string;
  childNodeId?: string;
}

export interface JsonGraphNodeData extends Record<string, unknown> {
  id: string;
  title: string;
  kind: 'object' | 'array' | 'primitive';
  jsonPath: string;
  rows: JsonNodeRow[];
  childCount: number;
  hiddenDescendantCount: number;
  isCollapsed: boolean;
  isMatch: boolean;
  isActiveMatch: boolean;
  width: number;
  height: number;
}

export interface JsonGraphEdgeData {
  id: string;
  source: string;
  target: string;
  label?: string;
}

export interface JsonParseDiagnostic {
  message: string;
  line?: number;
  column?: number;
}

export interface JsonGraphStats {
  nodeCount: number;
  edgeCount: number;
  maxDepth: number;
}

export type JsonParseResult =
  | {
      ok: true;
      format: DataFormat;
      value: unknown;
      nodes: JsonGraphNodeData[];
      edges: JsonGraphEdgeData[];
      stats: JsonGraphStats;
    }
  | {
      ok: false;
      format: DataFormat;
      error: JsonParseDiagnostic;
    };

export interface JsonLayoutOptions {
  direction: LayoutDirection;
  collapsedIds: ReadonlySet<string>;
  matchedIds?: ReadonlySet<string>;
  activeMatchId?: string | null;
}

export interface LayoutedFlowNode {
  id: string;
  type: 'jsonNode';
  position: { x: number; y: number };
  data: JsonGraphNodeData;
}

export interface LayoutedFlowEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
}

export interface LayoutedJsonGraph {
  nodes: LayoutedFlowNode[];
  edges: LayoutedFlowEdge[];
  visibleNodeCount: number;
}
