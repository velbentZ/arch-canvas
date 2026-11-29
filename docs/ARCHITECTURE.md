# ArchCanvas Architecture

## 1. Design Philosophy
ArchCanvas is designed as a **local-first visual engineering workbench** with four cohesive studios sharing a single project document model, design token system, and export pipeline:

1. **Strict Pure-Logic / UI Separation**:
   Every graph transformation, layout computation, search index, serialization, and heuristic parsing routine lives in pure TypeScript modules with zero React dependencies. This makes algorithms fast, deterministic, and exhaustively unit-testable in Node/Vitest.
2. **Modular Feature Slices**:
   Each workbench studio lives under `src/modules/<feature>/` and exposes a single workspace component plus pure domain helpers. Modules never import each other's internal components; cross-module actions (e.g., "Export Flow to Mermaid Studio" or "Load AI output into Canvas") flow through the typed actions in `src/core/store.tsx`.
3. **Modern Web Platform Standards**:
   - **Color Scheme**: `<meta name="color-scheme" content="light dark">` + synchronous inline FOUC-prevention script + CSS `:root:has(> head > meta[name="color-scheme"][content="..."])` mapping so CSS `light-dark()` and native browser UI stay in sync across `system | light | dark` modes.
   - **Modals**: Native `<dialog>` with `showModal()`, `closedby="any"` (with pointer-bounds fallback), and `overscroll-behavior: contain`.
   - **Scrollbars**: Standard `scrollbar-color` / `scrollbar-width: thin` with `@supports not (scrollbar-color: auto)` WebKit fallback.

## 2. Unified Document Model (`src/core/types.ts`)
A single `ArchCanvasDocument` encapsulates the entire workspace so users can save/restore locally or import/export a portable `.archcanvas.json` project file:

```ts
export type WorkspaceMode =
  | 'json-crack'
  | 'mermaid-studio'
  | 'flow-canvas'
  | 'ai-diagram';

export interface ArchCanvasDocument {
  version: 1;
  id: string;
  name: string;
  updatedAt: string;
  activeMode: WorkspaceMode;
  jsonCrack: {
    source: string;
    format: 'json' | 'yaml';
    direction: 'LR' | 'TB';
  };
  mermaidStudio: {
    code: string;
    look: 'classic' | 'handDrawn';
    templateId: string;
  };
  flowCanvas: {
    nodes: FlowArchNode[];
    edges: FlowArchEdge[];
    direction: 'LR' | 'TB';
  };
}
```

## 3. Module Architecture

### 3.1 Core Shell (`src/core/`, `src/components/`)
- `storage.ts`: Versioned LocalStorage persistence (`archcanvas:doc:v1`), safe error handling for restricted storage, strict schema validator for imported `.archcanvas.json` files.
- `theme.ts`: Tri-state (`system | light | dark`) controller mutating `<meta name="color-scheme">` and syncing `localStorage("color-scheme")` + cross-tab `storage` events.
- `exportUtils.ts`: Deterministic Blob file downloads, clipboard copy helper, and DOM-to-PNG/SVG capture using `html-to-image`.
- `store.tsx`: React Context + Reducer holding the active `ArchCanvasDocument`, debounced autosave, cross-module bridges (`loadMermaidCode`, `loadFlowGraph`), and toast notifications.

### 3.2 Module 1 — JSON / YAML Crack (`src/modules/json-crack/`)
- `parser.ts`: Auto-detects JSON vs YAML (`js-yaml`), parses with line/column diagnostics, converts between JSON & YAML, and transforms arbitrary nested structures into typed graph nodes (object/array/primitive summary rows) and edges with canonical RFC-style JSONPath (`$`, `$.users[0].name`, `$["special key"]`).
- `layout.ts`: Pure Dagre layout engine (`LR` / `TB`) estimating node widths & heights from row content, handling collapsed subtrees (filtering descendants & attaching `hiddenCount` metadata).
- `search.ts`: Pure case-insensitive key/value/path matcher returning matching node IDs for highlight & focus cycling.
- `JsonCrackWorkspace.tsx`, `JsonCodeEditor.tsx`, `JsonNodeCard.tsx`: Split-pane editor + React Flow canvas with collapse/expand toggles, search bar with Prev/Next focus jump, click-to-copy JSONPath badge, and PNG/SVG export.

### 3.3 Module 2 — Mermaid Live Studio (`src/modules/mermaid-studio/`)
- `templates.ts`: Curated engineering templates (Microservices Architecture, Auth Sequence Diagram, E-Commerce ER Diagram, Order State Machine, C4 System Context).
- `renderer.ts`: Safe Mermaid initialization/rendering pipeline supporting `classic` vs `handDrawn` look, light/dark theme alignment, syntax error parsing, and SVG/PNG export.
- `MermaidWorkspace.tsx`: Split code editor + template drawer + interactive pan/zoom SVG canvas.

### 3.4 Module 3 — Visual Flow Canvas (`src/modules/flow-canvas/`)
- `catalog.ts`: Engineering component definitions (`client`, `gateway`, `service`, `database`, `redis`, `mq`, `external`) with semantic icons, default ports, and color accents.
- `layout.ts`: Pure Dagre auto-alignment layout (`LR` / `TB`).
- `toMermaid.ts`: Pure graph-to-Mermaid `flowchart` code generator preserving node shapes (cylinder for DB, hexagon for MQ/Cache, stadium for Client/External) and edge labels.
- `FlowCanvasWorkspace.tsx`, `ArchNode.tsx`, `NodeInspector.tsx`: Drag-and-drop palette, interactive React Flow editor, inline property inspector, one-click layout, export PNG/SVG or push to Mermaid Studio.

### 3.5 Module 4 — AI & Heuristic Diagram Assistant (`src/modules/ai-diagram/`)
- `heuristics.ts`: Zero-network offline parser that detects:
  1. ASCII/Unicode directory trees (`├──`, `└──`, indentation) → hierarchical Mermaid / Flow graph.
  2. TypeScript `interface` / `type` / `class` definitions → Mermaid class/ER diagram & Flow nodes.
  3. Arrow-separated architecture notes (`Client -> Gateway -> Auth Service -> Postgres`) → Flow architecture nodes with auto-inferred component kinds & Mermaid flowchart.
- `client.ts`: Browser-only OpenAI-compatible `/chat/completions` client (credentials stored solely in `localStorage` under `archcanvas:ai-config:v1`, never bundled or transmitted elsewhere).
- `AiDiagramWorkspace.tsx`: Split prompt/input studio, offline heuristic fallback toggle, API config drawer, live preview, and one-click "Open in Mermaid Studio" / "Open in Flow Canvas".
