# ArchCanvas Progress Log

## Current Status
- **Active Phase**: Phase 5 (Module 4: AI & Offline Heuristic Diagram Assistant + Final Polish) — Ready for Handoff Checkpoint 2
- **Last Completed Phase**: Phase 4 (Module 3: Drag-and-Drop Flow Architecture Canvas)
- **GitHub Remote**: `https://github.com/velbentZ/arch-canvas` (branch `main`, synced)
- **Verification Gate**: `npm test && npm run typecheck && npm run build` — **GREEN** (12 test files, 138/138 tests passing, 0 TS errors, clean Vite production build)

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
4. **Phase 3 (`36f6df4`) — Module 2: Mermaid Live Architecture Studio (`src/modules/mermaid-studio/`)**:
   - Curated template library (`templates.ts`, 9 unit tests) with 5 Mermaid v11 engineering templates: Microservices Architecture, OAuth2 & JWT Auth Sequence, E-Commerce Domain ER, Order Lifecycle State Machine, and C4 System Context.
   - Pure render & export engine (`renderer.ts`, 37 unit tests, implemented with Codex `gpt-6.2-sol`): diagram type detection, line/column syntax diagnostics, serialized `classic`/`handDrawn` + light/dark rendering, targeted SVG sanitization preserving Mermaid styles/labels, and SVG/high-DPI PNG export.
   - Interactive split studio (`MermaidWorkspace.tsx`, `MermaidEditorPane.tsx`, `MermaidPreviewCanvas.tsx`) + accessible toolbar roving-tabindex fallback (`src/core/toolbar.ts`) wired into `AppShell.tsx`: debounced live rendering, retaining last valid diagram during syntax edits, pointer drag-pan + wheel/button zoom + double-click reset, template picker, copy code, and SVG/PNG export.
   - Verified with 46 unit tests + 1 workspace integration test (103 total tests across 10 files).
5. **Phase 4 (`8335885`) — Module 3: Drag-and-Drop Flow Architecture Canvas (`src/modules/flow-canvas/`)**:
   - Component catalog (`catalog.ts`): 7 engineering node types (`client`, `gateway`, `service`, `database`, `redis`, `mq`, `external`) with semantic icons, default subtitles, color tokens, and accent swatches.
   - Pure Dagre auto-layout (`layout.ts`) & React Flow → Mermaid exporter (`toMermaid.ts`) implemented with Codex (`gpt-6.2-sol`, 34 unit tests including Mermaid v11 parser validation): non-mutating `LR`/`TB` layout, semantic Mermaid shapes per component kind, reserved-keyword ID sanitization, label escaping, subtitle support, and animated/solid arrow mapping.
   - Interactive React Flow studio (`FlowCanvasWorkspace.tsx`, `ArchNode.tsx`, `ComponentPalette.tsx`, `NodeInspector.tsx`, `FlowToolbar.tsx`) wired into `AppShell.tsx`: drag-to-add & click-to-add palette, interactive edge wiring, node/edge property inspector (label, subtitle, kind, accent color, duplicate/delete, animated stream toggle), one-click Dagre auto-layout, PNG/SVG export, Copy Mermaid, and one-click "Open in Mermaid Studio" cross-module bridge.
   - Verified with 34 engine unit tests + 1 workspace integration test (138 total tests across 12 files).

## Next Immediate Steps (Checkpoint 2 Handoff)
1. **Phase 5 — Module 4: AI & Offline Heuristic Diagram Assistant (`src/modules/ai-diagram/`)**:
   - `heuristics.ts` (pure offline parser, delegate to `codex`/`gpt-6.2-sol`): parse ASCII/Unicode directory trees (`├──`, `└──`, indented trees), TypeScript `interface`/`type`/`class` definitions, and arrow-separated architecture specs (`Client -> Gateway -> Auth -> Postgres`) into both valid Mermaid diagrams and structured `FlowArchNode[]`/`FlowArchEdge[]` graphs.
   - `client.ts` & `prompt.ts`: Browser-local OpenAI-compatible `/chat/completions` client (stores endpoint/model/API key only in `localStorage` under `archcanvas:ai-config:v1`, never hardcoded) + system prompt templates for Mermaid & Flow JSON output.
   - `AiDiagramWorkspace.tsx` + subcomponents: split prompt/input studio, offline heuristic toggle (works 100% zero-network out of the box), local API config panel, live output preview, and one-click "Open in Mermaid Studio" & "Open in Flow Canvas" bridges (`openInMermaidStudio`, `openInFlowCanvas`); wire into `src/components/AppShell.tsx`.
2. **Final Polish & Documentation**:
   - Write comprehensive `README.md` with feature overview, architecture highlights, keyboard/accessibility notes, local development commands, and offline/privacy guarantees.
   - Add full unit & integration tests for Module 4, run final verification gate (`npm test && npm run typecheck && npm run build`), update `docs/PLAN.md` & `docs/PROGRESS.md`, commit, and push to `origin/main`.

## Key Notes & Constraints
- **Pure logic vs UI**: Keep graph/layout/export/parsing logic strictly in pure `.ts` modules (zero React imports); keep individual files <= 300–400 lines.
- **Model redline**: When delegating to `codex`, **STRICTLY ONLY** use `gpt-6.2-sol` (NEVER any other codex model!).
- **Store hooks already ready**: `src/core/store.tsx` already provides `doc.mermaidStudio`, `updateMermaidStudio`, `doc.flowCanvas`, `updateFlowCanvas`, `openInMermaidStudio`, `openInFlowCanvas`, `resolvedTheme`, and `pushToast`.
- **Verification gate**: Always run `npm test && npm run typecheck && npm run build` before committing and pushing.
