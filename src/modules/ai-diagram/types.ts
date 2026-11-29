import type { FlowArchEdge, FlowArchNode } from '../../core/types';

export type HeuristicInputKind = 'auto' | 'directory-tree' | 'typescript-types' | 'architecture-flow';
export type DetectedInputKind = Exclude<HeuristicInputKind, 'auto'>;

export interface DiagramGenerationResult {
  source: 'heuristic' | 'openai';
  detectedKind: DetectedInputKind | 'ai-generated';
  title: string;
  summary: string;
  mermaidCode: string;
  nodes: FlowArchNode[];
  edges: FlowArchEdge[];
  warnings: string[];
}

export interface AiApiConfig {
  baseUrl: string;
  model: string;
  apiKey: string;
  temperature: number;
}

export interface AiProviderPreset {
  id: string;
  label: string;
  baseUrl: string;
  defaultModel: string;
  requiresApiKey: boolean;
}

export interface AiSamplePreset {
  id: string;
  label: string;
  kind: DetectedInputKind;
  description: string;
  input: string;
}
