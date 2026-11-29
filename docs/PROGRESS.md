# ArchCanvas Progress Log

## Current Status
- **Active Phase**: Phase 4 (Module 3: Drag-and-Drop Flow Architecture Canvas)
- **Last Completed Phase**: Phase 3 (Module 2: Mermaid Live Architecture Studio)
- **GitHub Remote**: `https://github.com/velbentZ/arch-canvas` (branch `main`, synced)
- **Verification Gate**: `npm test && npm run typecheck && npm run build` — **GREEN** (10 test files, 103/103 tests passing, 0 TS errors, clean Vite production build)

## Completed Milestones
1. **Phase 0 (`3ed6384`) — Documentation, Toolchain & GitHub Setup**:
   - Created `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/PLAN.md`, `docs/PROGRESS.md`.
   - Configured Vite 6 + React 19 + TypeScript 5.7 + Tailwind CSS v4 + `@xyflow/react` + `mermaid` + `@dagrejs/dagre` + `js-yaml` + `html-to-image` + `lucide-react` + Vitest + Testing Library.
   - Created & pushed public GitHub repository `velbentZ/arch-canvas`.
2. **Phase 1 (`34d884c`) — Core Data Model, Persistence, Theme & Workbench Shell**:
   - Implemented `src/core/` (`types.ts`, `defaults.ts`, `storage.ts`, `theme.ts`, `exportUtils.ts`, `store.tsx`).
   - Implemented `src/components/` (`AppShell.tsx`, `TopBar.tsx`, native `<dialog>` `ProjectModal.tsx`, `ToastViewport.tsx`).
   - Followed `modern-web-guidance` for `<meta name="color-scheme">` tri-state theming, native `<dialog>` with `closedby="any"` fallback, and standard CSS scrollbars.
   - Added Node 26 + jsdom `localStorage` polyfill in `src/test/setup.ts`.
3. **Phase 2 (`4c2c247`) — Module 1: JSON / YAML Crack (`src/modules/json-crack/`)**:
   - Pure engine (`parser.ts`, `layout.ts`, `search.ts`, `types.ts`) implemented with Codex (`gpt-6.2-sol`): JSON/YAML auto-detection & bidirectional conversion, line/column syntax diagnostics, canonical RFC JSONPath builder, Dagre `LR`/`TB` layout, subtree collapse/expand with `hiddenDescendantCount`, and case-insensitive graph search.
   - Interactive UI (`JsonCrackWorkspace.tsx`, `JsonCodeEditor.tsx`, `JsonNodeCard.tsx`, `JsonToolbar.tsx`) wired into `AppShell.tsx`: click-to-copy JSONPath with toast, search match highlighting & auto-centering (with auto-expand when match is hidden), collapse/expand controls, sample presets (Cloud JSON, Kubernetes YAML), PNG/SVG export.
   - Verified with 43 engine unit tests + 2 workspace integration tests (56 total tests across 7 files, zero warnings).
4. **Phase 3 — Module 2: Mermaid Live Architecture Studio (`src/modules/mermaid-studio/`)**:
   - Curated template library (`templates.ts`, 9 unit tests) with 5 Mermaid v11 engineering templates: Microservices Architecture, OAuth2 & JWT Auth Sequence, E-Commerce Domain ER, Order Lifecycle State Machine, and C4 System Context.
   - Pure render & export engine (`renderer.ts`, 37 unit tests, implemented with Codex `gpt-6.2-sol`): diagram type detection, line/column syntax diagnostics, serialized `classic`/`handDrawn` + light/dark rendering, targeted SVG sanitization preserving Mermaid styles/labels, and SVG/high-DPI PNG export.
   - Interactive split studio (`MermaidWorkspace.tsx`, `MermaidEditorPane.tsx`, `MermaidPreviewCanvas.tsx`) + accessible toolbar roving-tabindex fallback (`src/core/toolbar.ts`) wired into `AppShell.tsx`: debounced live rendering, retaining last valid diagram during syntax edits, pointer drag-pan + wheel/button zoom + double-click reset, template picker, copy code, and SVG/PNG export.
   - Verified with 46 unit tests + 1 workspace integration test (103 total tests across 10 files).

## Next Immediate Steps (Checkpoint 1 Handoff)
1. **Phase 3 — Module 2: Mermaid Live Architecture Studio (`src/modules/mermaid-studio/`)**:
   - `templates.ts`: Built-in engineering templates (Microservices Architecture, Auth Sequence Diagram, E-Commerce ER Diagram, Order State Machine, C4 System Context).
   - `renderer.ts`: Safe Mermaid rendering & export pipeline supporting `classic` vs `handDrawn` look, light/dark theme alignment, syntax error extraction, high-res SVG & PNG export.
   - `MermaidWorkspace.tsx` + supporting subcomponents: Split code editor, template selector, interactive pan/zoom SVG viewport, look toggle, PNG/SVG export; wire into `src/components/AppShell.tsx`.
   - Write unit & integration tests, run `npm test && npm run typecheck && npm run build`, commit, update `docs/PLAN.md` & `docs/PROGRESS.md`, and push.
2. **Phase 4 — Module 3: Drag-and-Drop Flow Architecture Canvas (`src/modules/flow-canvas/`)**:
   - `catalog.ts`: Engineering component blocks (`client`, `gateway`, `service`, `database`, `redis`, `mq`, `external`).
   - Pure `layout.ts` (Dagre auto-alignment `LR`/`TB`) and `toMermaid.ts` (React Flow → Mermaid `flowchart` generator).
   - Interactive `FlowCanvasWorkspace.tsx`, `ArchNode.tsx`, `NodeInspector.tsx`: drag-to-add palette, connect edges, edit node/edge labels & styles, one-click Dagre auto-layout, export Mermaid/PNG/SVG, and "Open in Mermaid Studio" bridge (`openInMermaidStudio` in `src/core/store.tsx`).
   - Write unit & integration tests, run full verification gate, commit, update docs, and push.
3. **Checkpoint 2 Handoff**:
   - After Phase 3 & Phase 4 are committed & pushed, update `docs/PROGRESS.md` and launch a fresh top-level thread via `t3_thread_launch` for **Phase 5 (Module 4: AI & Offline Heuristic Diagram Assistant + Final Polish & README.md)**.

## Key Notes & Constraints
- **Pure logic vs UI**: Keep graph/layout/export/parsing logic strictly in pure `.ts` modules (zero React imports); keep individual files <= 300–400 lines.
- **Model redline**: When delegating to `codex`, **STRICTLY ONLY** use `gpt-6.2-sol` (NEVER any other codex model!).
- **Store hooks already ready**: `src/core/store.tsx` already provides `doc.mermaidStudio`, `updateMermaidStudio`, `doc.flowCanvas`, `updateFlowCanvas`, `openInMermaidStudio`, `openInFlowCanvas`, `resolvedTheme`, and `pushToast`.
- **Verification gate**: Always run `npm test && npm run typecheck && npm run build` before committing and pushing.
