# ArchCanvas — Agent Engineering Guide

## Project Summary
**ArchCanvas** is an offline-first, high-craft visual architecture diagramming & structured data visualization workbench (combining Excalidraw-style architecture canvas, Mermaid live studio, JSON Crack graph explorer, and AI/heuristic diagram generation).

## Architecture & Directory Map
- `src/core/` — Unified document model (`types.ts`), LocalStorage persistence & JSON project I/O (`storage.ts`), `<meta name="color-scheme">` theme controller (`theme.ts`), export utilities (`exportUtils.ts`), and global workbench context (`store.tsx`).
- `src/components/` — App shell (`AppShell.tsx`), top navigation bar (`TopBar.tsx`), native `<dialog>` project/settings modal (`ProjectModal.tsx`), toast notifications (`ToastViewport.tsx`).
- `src/modules/json-crack/` — Module 1: JSON/YAML auto-detect, pure graph parser (`parser.ts`), Dagre layout (`layout.ts`), search/JSONPath helpers (`search.ts`), React Flow interactive graph UI (`JsonCrackWorkspace.tsx`, `JsonNodeCard.tsx`, `JsonCodeEditor.tsx`).
- `src/modules/mermaid-studio/` — Module 2: Built-in engineering templates (`templates.ts`), Mermaid renderer/exporter (`renderer.ts`), split editor + pan/zoom canvas with hand-drawn/classic look switch (`MermaidWorkspace.tsx`).
- `src/modules/flow-canvas/` — Module 3: Drag-and-drop React Flow architecture editor with component palette (Client, API Gateway, Service, Database, Redis, MQ, External), node inspector, Dagre auto-layout (`layout.ts`), and Mermaid code exporter (`toMermaid.ts`).
- `src/modules/ai-diagram/` — Module 4: Local OpenAI-compatible API client (`client.ts`), offline heuristic parser for directory trees & TypeScript interfaces (`heuristics.ts`), and one-click load into Mermaid Studio / Flow Canvas (`AiDiagramWorkspace.tsx`).
- `docs/` — `ARCHITECTURE.md`, `PLAN.md`, `PROGRESS.md` (single source of truth for cross-session handoff).

## Engineering Constraints
- Strictly separate pure algorithms (`parser.ts`, `layout.ts`, `exporter.ts`, `heuristics.ts`) from React components.
- Keep individual files <= 300–400 lines (hard split trigger at 500 lines).
- Follow `modern-web-guidance` for theme (`<meta name="color-scheme">` + `light-dark()`), native `<dialog>`, and standard scrollbars.
- Multi-agent model rule: when delegating to `codex`, **ONLY** use `gpt-6.2-sol`.

## Commands
- Dev server: `npm run dev`
- Type check: `npm run typecheck` (`tsc --noEmit`)
- Unit & integration tests: `npm test` (`vitest run`)
- Production build: `npm run build` (`vite build`)
- Full verification gate: `npm test && npm run typecheck && npm run build`
