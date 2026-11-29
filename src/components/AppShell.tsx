import { useState } from 'react';
import { useWorkbench } from '../core/store';
import { AiDiagramWorkspace } from '../modules/ai-diagram/AiDiagramWorkspace';
import { FlowCanvasWorkspace } from '../modules/flow-canvas/FlowCanvasWorkspace';
import { JsonCrackWorkspace } from '../modules/json-crack/JsonCrackWorkspace';
import { MermaidWorkspace } from '../modules/mermaid-studio/MermaidWorkspace';
import { ProjectModal } from './ProjectModal';
import { ToastViewport } from './ToastViewport';
import { TopBar } from './TopBar';

export function AppShell() {
  const { doc } = useWorkbench();
  const [projectModalOpen, setProjectModalOpen] = useState(false);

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
          <AiDiagramWorkspace />
        )}
      </main>

      <ProjectModal open={projectModalOpen} onClose={() => setProjectModalOpen(false)} />
      <ToastViewport />
    </div>
  );
}
