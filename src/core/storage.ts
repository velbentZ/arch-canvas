import { createDefaultDocument } from './defaults';
import type { ArchCanvasDocument, ArchNodeKind, WorkspaceMode } from './types';

export const STORAGE_KEY = 'archcanvas:doc:v1';

const VALID_MODES = new Set<WorkspaceMode>([
  'json-crack',
  'mermaid-studio',
  'flow-canvas',
  'ai-diagram',
]);

const VALID_KINDS = new Set<ArchNodeKind>([
  'client',
  'gateway',
  'service',
  'database',
  'redis',
  'mq',
  'external',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateDocument(raw: unknown): ArchCanvasDocument | null {
  if (!isRecord(raw) || raw.version !== 1) {
    return null;
  }

  const fallback = createDefaultDocument();
  const activeMode =
    typeof raw.activeMode === 'string' && VALID_MODES.has(raw.activeMode as WorkspaceMode)
      ? (raw.activeMode as WorkspaceMode)
      : fallback.activeMode;

  const jsonCrackRaw = isRecord(raw.jsonCrack) ? raw.jsonCrack : {};
  const mermaidRaw = isRecord(raw.mermaidStudio) ? raw.mermaidStudio : {};
  const flowRaw = isRecord(raw.flowCanvas) ? raw.flowCanvas : {};

  const nodes = Array.isArray(flowRaw.nodes)
    ? flowRaw.nodes
        .filter((item): item is Record<string, unknown> => isRecord(item))
        .map((item, idx) => {
          const pos = isRecord(item.position) ? item.position : {};
          const data = isRecord(item.data) ? item.data : {};
          const rawKind = typeof data.kind === 'string' ? data.kind : 'service';
          const kind: ArchNodeKind = VALID_KINDS.has(rawKind as ArchNodeKind)
            ? (rawKind as ArchNodeKind)
            : 'service';
          return {
            id: typeof item.id === 'string' && item.id.trim() ? item.id : `node-${idx + 1}`,
            type: 'archNode' as const,
            position: {
              x: typeof pos.x === 'number' && Number.isFinite(pos.x) ? pos.x : idx * 200,
              y: typeof pos.y === 'number' && Number.isFinite(pos.y) ? pos.y : 100,
            },
            data: {
              label: typeof data.label === 'string' && data.label.trim() ? data.label : 'Service',
              subtitle: typeof data.subtitle === 'string' ? data.subtitle : undefined,
              kind,
              accent: typeof data.accent === 'string' ? data.accent : undefined,
            },
          };
        })
    : fallback.flowCanvas.nodes;

  const nodeIds = new Set(nodes.map((n) => n.id));
  const edges = Array.isArray(flowRaw.edges)
    ? flowRaw.edges
        .filter((item): item is Record<string, unknown> => isRecord(item))
        .filter(
          (item) =>
            typeof item.source === 'string' &&
            typeof item.target === 'string' &&
            nodeIds.has(item.source) &&
            nodeIds.has(item.target)
        )
        .map((item, idx) => ({
          id: typeof item.id === 'string' && item.id.trim() ? item.id : `edge-${idx + 1}`,
          source: item.source as string,
          target: item.target as string,
          label: typeof item.label === 'string' ? item.label : undefined,
          animated: Boolean(item.animated),
        }))
    : fallback.flowCanvas.edges;

  return {
    version: 1,
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id : fallback.id,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : fallback.name,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    activeMode,
    jsonCrack: {
      source:
        typeof jsonCrackRaw.source === 'string'
          ? jsonCrackRaw.source
          : fallback.jsonCrack.source,
      format: jsonCrackRaw.format === 'yaml' ? 'yaml' : 'json',
      direction: jsonCrackRaw.direction === 'TB' ? 'TB' : 'LR',
    },
    mermaidStudio: {
      code:
        typeof mermaidRaw.code === 'string' ? mermaidRaw.code : fallback.mermaidStudio.code,
      look: mermaidRaw.look === 'handDrawn' ? 'handDrawn' : 'classic',
      templateId:
        typeof mermaidRaw.templateId === 'string'
          ? mermaidRaw.templateId
          : fallback.mermaidStudio.templateId,
    },
    flowCanvas: {
      nodes,
      edges,
      direction: flowRaw.direction === 'TB' ? 'TB' : 'LR',
    },
  };
}

export function loadDocument(storage: Pick<Storage, 'getItem'> | null = getSafeStorage()): ArchCanvasDocument {
  if (!storage) {
    return createDefaultDocument();
  }
  try {
    const rawText = storage.getItem(STORAGE_KEY);
    if (!rawText) {
      return createDefaultDocument();
    }
    const parsed: unknown = JSON.parse(rawText);
    return validateDocument(parsed) ?? createDefaultDocument();
  } catch {
    return createDefaultDocument();
  }
}

export function saveDocument(
  doc: ArchCanvasDocument,
  storage: Pick<Storage, 'setItem'> | null = getSafeStorage()
): boolean {
  if (!storage) {
    return false;
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(doc));
    return true;
  } catch {
    return false;
  }
}

export function serializeDocument(doc: ArchCanvasDocument): string {
  return JSON.stringify(doc, null, 2);
}

export function parseImportedDocument(
  text: string
): { ok: true; document: ArchCanvasDocument } | { ok: false; error: string } {
  try {
    const parsed: unknown = JSON.parse(text);
    const validated = validateDocument(parsed);
    if (!validated) {
      return {
        ok: false,
        error: 'Invalid ArchCanvas project file: expected version 1 JSON structure.',
      };
    }
    return { ok: true, document: { ...validated, updatedAt: new Date().toISOString() } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? `Invalid JSON: ${err.message}` : 'Invalid JSON payload.',
    };
  }
}

function getSafeStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}
