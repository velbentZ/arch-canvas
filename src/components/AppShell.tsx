import { useState } from 'react';
import { useWorkbench } from '../core/store';
import type { WorkspaceMode } from '../core/types';
import { FlowCanvasWorkspace } from '../modules/flow-canvas/FlowCanvasWorkspace';
import { JsonCrackWorkspace } from '../modules/json-crack/JsonCrackWorkspace';
import { MermaidWorkspace } from '../modules/mermaid-studio/MermaidWorkspace';
import { ProjectModal } from './ProjectModal';
import { ToastViewport } from './ToastViewport';
import { TopBar } from './TopBar';

const MODULE_META: Record<WorkspaceMode, { title: string; subtitle: string }> = {
  'json-crack': {
    title: 'JSON / YAML Crack Studio',
    subtitle: 'Interactive nested data graph, Dagre layout, JSONPath copy, and SVG/PNG export.',
  },
  'mermaid-studio': {
    title: 'Mermaid Live Studio',
    subtitle: 'Bidirectional code editor, curated engineering templates, and hand-drawn rendering.',
  },
  'flow-canvas': {
    title: 'Visual Architecture Flow Canvas',
    subtitle: 'Drag-and-drop system architecture blocks, auto-layout, and Mermaid export.',
  },
  'ai-diagram': {
    title: 'AI & Offline Heuristic Architect',
    subtitle: 'Generate Mermaid and Flow architecture diagrams via local OpenAI API or offline parsers.',
  },
};

export function AppShell() {
  const { doc } = useWorkbench();
  const [projectModalOpen, setProjectModalOpen] = useState(false);

  const meta = MODULE_META[doc.activeMode];

  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      <TopBar onOpenProjectModal={() => setProjectModalOpen(true)} />

      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        {doc.activeMode === 'json-crack' ? (
          <JsonCrackWorkspace />
        ) : doc.activeMode === 'mermaid-studio' ? (
          <MermaidWorkspace />
        ) : doc.activeMode === 'flow-canvas' ? (
          <FlowCanvasWorkspace />
        ) : (
          <section
            aria-label={meta.title}
            className="flex h-full w-full flex-col items-center justify-center p-8 text-center"
          >
            <div
              className="max-w-md rounded-2xl border p-6"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                {meta.title}
              </h2>
              <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {meta.subtitle}
              </p>
            </div>
          </section>
        )}
      </main>

      <ProjectModal open={projectModalOpen} onClose={() => setProjectModalOpen(false)} />
      <ToastViewport />
    </div>
  );
}
