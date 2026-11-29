import {
  ArrowDownUp,
  ArrowLeftRight,
  Code2,
  Download,
  Image as ImageIcon,
  LayoutGrid,
  Maximize2,
  Workflow,
} from 'lucide-react';
import { useRef } from 'react';
import { getFocusgroupAttr, useToolbarFocusgroupFallback } from '../../core/toolbar';
import type { LayoutDirection } from '../../core/types';

interface FlowToolbarProps {
  direction: LayoutDirection;
  onToggleDirection: () => void;
  onAutoLayout: () => void;
  onFitView: () => void;
  onCopyMermaid: () => void;
  onOpenInMermaid: () => void;
  onExportPng: () => void;
  onExportSvg: () => void;
}

export function FlowToolbar({
  direction,
  onToggleDirection,
  onAutoLayout,
  onFitView,
  onCopyMermaid,
  onOpenInMermaid,
  onExportPng,
  onExportSvg,
}: FlowToolbarProps) {
  const toolbarRef = useRef<HTMLDivElement>(null);
  useToolbarFocusgroupFallback(toolbarRef);

  return (
    <div
      ref={toolbarRef}
      role="toolbar"
      aria-label="Flow architecture canvas controls"
      {...getFocusgroupAttr('horizontal')}
      className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border p-1.5"
      style={{
        background: 'var(--bg-surface)',
        borderColor: 'var(--border-strong)',
        boxShadow: 'var(--shadow-md)',
      }}
    >
      <div role="group" aria-label="Layout controls" className="flex items-center gap-1">
        <button
          type="button"
          onClick={onToggleDirection}
          title={`Switch layout direction (currently ${direction})`}
          className="ac-toolbar-btn flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium"
        >
          {direction === 'LR' ? (
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{direction}</span>
        </button>

        <button
          type="button"
          onClick={onAutoLayout}
          title="Auto-align nodes with Dagre"
          className="ac-toolbar-btn flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium"
        >
          <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" style={{ color: 'var(--accent-primary)' }} />
          <span>Auto-Layout</span>
        </button>

        <button
          type="button"
          aria-label="Fit canvas to view"
          title="Fit canvas to view"
          onClick={onFitView}
          className="ac-toolbar-btn flex items-center justify-center rounded-lg border p-1.5"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <span role="separator" aria-orientation="vertical" className="ac-toolbar-sep" />

      <div role="group" aria-label="Mermaid bridge" className="flex items-center gap-1">
        <button
          type="button"
          onClick={onCopyMermaid}
          title="Copy Mermaid flowchart code"
          className="ac-toolbar-btn flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium"
        >
          <Code2 className="h-3.5 w-3.5" aria-hidden="true" style={{ color: 'var(--accent-violet)' }} />
          <span>Copy Mermaid</span>
        </button>

        <button
          type="button"
          onClick={onOpenInMermaid}
          title="Open generated diagram in Mermaid Studio"
          className="ac-toolbar-btn flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium"
        >
          <Workflow className="h-3.5 w-3.5" aria-hidden="true" style={{ color: 'var(--accent-primary)' }} />
          <span>Open in Mermaid</span>
        </button>
      </div>

      <span role="separator" aria-orientation="vertical" className="ac-toolbar-sep" />

      <div role="group" aria-label="Image export" className="flex items-center gap-1">
        <button
          type="button"
          onClick={onExportPng}
          title="Export canvas as PNG"
          className="ac-toolbar-btn flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium"
        >
          <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" style={{ color: 'var(--accent-cyan)' }} />
          <span>PNG</span>
        </button>

        <button
          type="button"
          onClick={onExportSvg}
          title="Export canvas as SVG"
          className="ac-toolbar-btn flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" style={{ color: 'var(--accent-emerald)' }} />
          <span>SVG</span>
        </button>
      </div>
    </div>
  );
}
