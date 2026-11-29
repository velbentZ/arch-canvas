<img src="assets/icon.svg" width="64" height="64" alt="ArchCanvas icon">

# ArchCanvas

**Offline-first visual architecture diagramming & structured data visualization workbench.**

ArchCanvas combines four cohesive engineering studios in a single local-first React + TypeScript application—bringing together JSON/YAML Crack graph exploration, a live Mermaid v11 architecture studio, a drag-and-drop visual Flow architecture canvas, and a zero-network AI & heuristic diagram assistant.

---

## Key Capabilities

### 1. JSON / YAML Crack Studio
- **Auto-detect & Bidirectional Conversion**: Paste or edit JSON or YAML with real-time line/column syntax diagnostics and one-click JSON ↔ YAML conversion and formatting.
- **Interactive Graph Explorer**: Pure Dagre `LR` / `TB` layout with subtree collapse/expand (`hiddenDescendantCount`), search highlighting, Prev/Next focus jump (automatically expanding collapsed ancestors), and click-to-copy canonical RFC JSONPath (`$`, `$.services[0].name`, `$["special key"]`).
- **High-DPI Export**: Export the rendered graph directly to PNG or SVG.

### 2. Mermaid Live Architecture Studio
- **Curated Engineering Templates**: Built-in Mermaid v11 templates for Microservices Architecture, OAuth2 & JWT Auth Sequence, E-Commerce Domain ER, Order Lifecycle State Machine, and C4 System Context.
- **Live Split Preview & Hand-Drawn Mode**: Debounced real-time rendering that preserves the last valid diagram while editing, supports `Classic` and `Hand-drawn` looks, syncs with Light/Dark themes, and provides pointer drag-pan + wheel/button zoom.
- **Targeted SVG Sanitization & Export**: Strips unsafe `<script>` / event handlers while retaining Mermaid styles/labels, with one-click SVG and 2× PNG export.

### 3. Visual Architecture Flow Canvas
- **Engineering Component Palette**: Drag-and-drop or click-to-add 7 semantic system blocks—**Client**, **API Gateway**, **Microservice**, **Database**, **Redis Cache**, **Message Queue**, and **External API**—with distinct iconography and color accents.
- **Interactive Wiring & Inspector**: Connect nodes, edit labels/subtitles/kinds/accent colors, toggle animated async streams, duplicate/delete elements, and one-click **Dagre Auto-Layout** (`LR` / `TB`).
- **Bi-Directional Bridge**: Export any canvas directly to valid Mermaid v11 `flowchart` syntax (preserving semantic shapes like cylinders for DBs and hexagons for Redis/MQ) or click **Open in Mermaid Studio**.

### 4. AI & Offline Heuristic Architect
- **Zero-Network Offline Heuristic Engine**: Works 100% offline out of the box—automatically detects and transforms:
  1. **Arrow architecture notes** (`Client (React) -> API Gateway -[gRPC]-> Auth Service -> Redis`, dotted async `-.->` streams) into both Mermaid `flowchart` and auto-aligned Flow Canvas nodes with inferred `ArchNodeKind` types.
  2. **TypeScript declarations** (`interface`, `type`, `class`, `enum`) into Mermaid `classDiagram` with `extends` / `implements` / reference edges plus Flow Canvas nodes.
  3. **ASCII / Unicode directory trees** (`├──`, `└──`, `|--`, indented trees) into hierarchical Mermaid and Flow diagrams.
- **Browser-Local OpenAI-Compatible Client**: Optional `/chat/completions` integration supporting OpenAI, **Ollama Local**, **LM Studio**, DeepSeek, and OpenRouter. Validates Mermaid v11 responses and automatically falls back or rebuilds from structured graph JSON when needed.
- **One-Click Cross-Module Bridges**: Send any generated result straight into **Mermaid Studio** or **Flow Canvas** with one click.

---

## Privacy, Portability & Web Standards

- **100% Local-First & Private**: Project state auto-saves to `localStorage` (`archcanvas:doc:v1`). Optional AI API settings live strictly in your browser (`archcanvas:ai-config:v1`) with one-click key clearing—no backend proxy, telemetry, or bundled credentials.
- **Portable `.archcanvas.json` Projects**: Export and import the entire multi-studio workspace as a single validated JSON document via the native `<dialog>` Project Settings modal.
- **Modern Web Platform & Accessibility**:
  - Tri-state `system | light | dark` theme powered by `<meta name="color-scheme">` + CSS `light-dark()` with zero FOUC and cross-tab sync.
  - Native `<dialog>` modal (`showModal()`, `closedby="any"` with pointer-bounds fallback), native `<details>` collapsible disclosure, `focusgroup="toolbar wrap"` progressive roving-tabindex toolbars, and `:user-invalid` / `aria-invalid` accessible form validation.

---

## Architecture

Every graph parser, Dagre layout routine, Mermaid serializer, and heuristic engine lives in pure, React-free TypeScript modules for deterministic behavior and fast unit testing:

```text
arch-canvas/
├── docs/
│   ├── ARCHITECTURE.md      # System design & module boundaries
│   ├── PLAN.md              # Phased implementation roadmap
│   └── PROGRESS.md          # Milestone & verification log
└── src/
    ├── core/                # Unified document types, storage, theme, exportUtils, toolbar, store
    ├── components/          # AppShell, TopBar, native <dialog> ProjectModal, ToastViewport
    └── modules/
        ├── json-crack/      # Pure JSON/YAML parser, Dagre layout, search + React Flow UI
        ├── mermaid-studio/  # Engineering templates, serialized Mermaid v11 renderer + studio UI
        ├── flow-canvas/     # 7-kind catalog, Dagre auto-layout, Mermaid exporter + canvas UI
        └── ai-diagram/      # Offline heuristics, TS parser, OpenAI client, prompt extractor + UI
```

---

## Tech Stack

- **UI & State**: React 19, TypeScript 5.7, Tailwind CSS v4, Lucide Icons
- **Visualization & Layout**: `@xyflow/react` (React Flow v12), `mermaid` v11, `@dagrejs/dagre`, `js-yaml`, `html-to-image`
- **Build & Test**: Vite 6, Vitest 3, Testing Library, jsdom

---

## Local Development

```bash
# Install dependencies
npm install

# Start local dev server
npm run dev

# Run unit & integration tests
npm test

# Type-check with TypeScript
npm run typecheck

# Production build
npm run build

# Full verification gate
npm test && npm run typecheck && npm run build
```
