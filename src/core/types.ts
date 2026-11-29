export type WorkspaceMode =
  | 'json-crack'
  | 'mermaid-studio'
  | 'flow-canvas'
  | 'ai-diagram';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';
export type LayoutDirection = 'LR' | 'TB';

export type ArchNodeKind =
  | 'client'
  | 'gateway'
  | 'service'
  | 'database'
  | 'redis'
  | 'mq'
  | 'external';

export interface FlowArchNodeData extends Record<string, unknown> {
  label: string;
  subtitle?: string;
  kind: ArchNodeKind;
  accent?: string;
}

export interface FlowArchNode {
  id: string;
  type: 'archNode';
  position: { x: number; y: number };
  data: FlowArchNodeData;
}

export interface FlowArchEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  animated?: boolean;
}

export interface JsonCrackState {
  source: string;
  format: 'json' | 'yaml';
  direction: LayoutDirection;
}

export interface MermaidStudioState {
  code: string;
  look: 'classic' | 'handDrawn';
  templateId: string;
}

export interface FlowCanvasState {
  nodes: FlowArchNode[];
  edges: FlowArchEdge[];
  direction: LayoutDirection;
}

export interface ArchCanvasDocument {
  version: 1;
  id: string;
  name: string;
  updatedAt: string;
  activeMode: WorkspaceMode;
  jsonCrack: JsonCrackState;
  mermaidStudio: MermaidStudioState;
  flowCanvas: FlowCanvasState;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}
