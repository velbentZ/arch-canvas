# ArchCanvas Implementation Plan

Each phase ends with full verification (`npm test && npm run typecheck && npm run build`), a clean git commit, `docs/PROGRESS.md` update, and `git push`.

## Phase 0 — Documentation, Toolchain & GitHub Setup
- [x] Architecture & planning docs (`AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/PLAN.md`, `docs/PROGRESS.md`).
- [x] Vite + React + TypeScript + Tailwind CSS v4 + `@xyflow/react` + `mermaid` + `@dagrejs/dagre` + `js-yaml` + `html-to-image` + `lucide-react` + Vitest + Testing Library setup.
- [x] Smoke test + typecheck + build verification.
- [x] Create GitHub repo `velbentZ/arch-canvas` and push initial scaffold.

## Phase 1 — Core Data Model, Persistence, Theme & Workbench Shell (`src/core/`, `src/components/`)
- [ ] Unified document types & default sample project (`src/core/types.ts`, `src/core/defaults.ts`).
- [ ] LocalStorage persistence & `.archcanvas.json` import/export validation (`src/core/storage.ts`).
- [ ] Modern `<meta name="color-scheme">` tri-state theme controller (`src/core/theme.ts`).
- [ ] Shared export/clipboard utilities (`src/core/exportUtils.ts`).
- [ ] Workbench store with autosave, toast queue, and cross-module bridges (`src/core/store.tsx`).
- [ ] Polished AppShell, TopBar mode switcher, native `<dialog>` Project/Settings modal, and ToastViewport.
- [ ] Unit & component integration tests + full verification + commit & push.

## Phase 2 — Module 1: JSON / YAML Crack Engine & Interactive Graph (`src/modules/json-crack/`)
- [ ] Pure JSON/YAML auto-detect, format conversion, error diagnostics, and graph transformer with canonical JSONPath (`parser.ts`).
- [ ] Pure Dagre `LR`/`TB` layout engine with collapse/expand subtree filtering (`layout.ts`).
- [ ] Pure search & match-navigation engine (`search.ts`).
- [ ] Interactive UI: `JsonCrackWorkspace.tsx`, `JsonCodeEditor.tsx`, `JsonNodeCard.tsx`, `JsonToolbar.tsx`.
- [ ] Features: JSON/YAML toggle & format, collapse/expand nodes, search highlight + focus centering, click-to-copy JSONPath, export PNG/SVG.
- [ ] Unit & integration tests + full verification + commit & push.
- **Session Handoff Checkpoint 1** → Launch fresh thread for Phase 3 & Phase 4.

## Phase 3 — Module 2: Mermaid Live Architecture Studio (`src/modules/mermaid-studio/`)
- [ ] Built-in engineering template library (`templates.ts`: Microservices, Sequence, ER, State Machine, C4).
- [ ] Mermaid render & export service (`renderer.ts`) with `classic` / `handDrawn` look and theme sync.
- [ ] Interactive split studio (`MermaidWorkspace.tsx`) with pan/zoom canvas, template picker, syntax diagnostics, and SVG/PNG export.
- [ ] Unit & integration tests + full verification + commit & push.

## Phase 4 — Module 3: Drag-and-Drop Flow Architecture Canvas (`src/modules/flow-canvas/`)
- [ ] Component catalog (`catalog.ts`: Client, API Gateway, Service, Database, Redis, MQ, External).
- [ ] Pure Dagre auto-layout (`layout.ts`) & React Flow → Mermaid exporter (`toMermaid.ts`).
- [ ] Interactive canvas (`FlowCanvasWorkspace.tsx`, `ArchNode.tsx`, `NodeInspector.tsx`) with drag-to-add, connect edges, edit node/edge labels & styles, auto-align, export Mermaid/PNG/SVG, and "Send to Mermaid Studio".
- [ ] Unit & integration tests + full verification + commit & push.
- **Session Handoff Checkpoint 2** → Launch fresh thread for Phase 5 & Final Polish.

## Phase 5 — Module 4: AI & Offline Heuristic Diagram Assistant + Final Polish (`src/modules/ai-diagram/`)
- [ ] Offline heuristic parser (`heuristics.ts`: directory trees, TypeScript interfaces/types, arrow architecture specs).
- [ ] Browser-local OpenAI-compatible API client (`client.ts`) & prompt templates (`prompt.ts`).
- [ ] Interactive AI studio (`AiDiagramWorkspace.tsx`) with local settings, offline mode, preview, and one-click load into Mermaid Studio or Flow Canvas.
- [ ] Final UX polish, full `README.md` documentation, end-to-end test suite, build verification, and final GitHub push.
