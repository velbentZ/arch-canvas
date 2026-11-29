import {
  AlertTriangle,
  Code2,
  Copy,
  Eye,
  GitBranch,
  Layers,
  Loader2,
  Network,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { copyTextToClipboard } from '../../core/exportUtils';
import { getFocusgroupAttr, useToolbarFocusgroupFallback } from '../../core/toolbar';
import type { ResolvedTheme } from '../../core/types';
import { ARCH_CATALOG_BY_KIND } from '../flow-canvas/catalog';
import { renderMermaidDiagram } from '../mermaid-studio/renderer';
import { AiComponentsList } from './AiComponentsList';
import type { DiagramGenerationResult } from './types';

type PreviewTab = 'preview' | 'code' | 'components';

interface AiResultPreviewProps {
  result: DiagramGenerationResult | null;
  resolvedTheme: ResolvedTheme;
  isGenerating: boolean;
  onOpenInMermaid: () => void;
  onOpenInFlow: () => void;
  onNotifyCopy: (copied: boolean) => void;
}

const KIND_LABELS: Record<DiagramGenerationResult['detectedKind'], string> = {
  'architecture-flow': 'Architecture Flow',
  'typescript-types': 'TypeScript Types',
  'directory-tree': 'Directory Tree',
  'ai-generated': 'AI Generated',
};

export function AiResultPreview({
  result,
  resolvedTheme,
  isGenerating,
  onOpenInMermaid,
  onOpenInFlow,
  onNotifyCopy,
}: AiResultPreviewProps) {
  const [activeTab, setActiveTab] = useState<PreviewTab>('preview');
  const [svg, setSvg] = useState<string | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [isRenderingSvg, setIsRenderingSvg] = useState(false);

  const svgHostRef = useRef<HTMLDivElement>(null);
  const actionsBarRef = useRef<HTMLDivElement>(null);
  useToolbarFocusgroupFallback(actionsBarRef);

  const mermaidCode = result?.mermaidCode ?? '';

  useEffect(() => {
    if (!mermaidCode) {
      setSvg(null);
      setRenderError(null);
      return;
    }

    let cancelled = false;
    setIsRenderingSvg(true);

    const timer = window.setTimeout(async () => {
      const rendered = await renderMermaidDiagram(mermaidCode, {
        theme: resolvedTheme,
        look: 'classic',
        idPrefix: 'archcanvas-ai-preview',
      });
      if (cancelled) return;
      setIsRenderingSvg(false);

      if (rendered.ok) {
        setSvg(rendered.svg);
        setRenderError(null);
      } else {
        setRenderError(rendered.error.message);
      }
    }, 60);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mermaidCode, resolvedTheme]);

  useEffect(() => {
    const host = svgHostRef.current;
    if (!host) return;
    host.innerHTML = svg ?? '';
  }, [svg, activeTab]);

  const handleCopyMermaid = async () => {
    if (!result?.mermaidCode) return;
    const copied = await copyTextToClipboard(result.mermaidCode);
    onNotifyCopy(copied);
  };

  if (!result) {
    return (
      <div
        className="flex min-h-0 flex-1 flex-col items-center justify-center p-8 text-center"
        style={{ background: 'var(--bg-canvas)' }}
      >
        <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
          Enter architecture notes, TypeScript definitions, or a directory tree to generate a diagram.
        </p>
      </div>
    );
  }

  const canOpenFlow = result.nodes.length > 0;

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
      style={{ background: 'var(--bg-canvas)' }}
    >
      {/* Result Header + Cross-Module Actions */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5"
        style={{
          background: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="truncate text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
              {result.title}
            </h2>
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
              style={{
                background: 'var(--accent-soft)',
                color: 'var(--accent-primary)',
              }}
            >
              {result.source === 'openai' ? 'OpenAI API' : 'Offline Heuristic'}
            </span>
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-medium"
              style={{
                background: 'var(--bg-elevated)',
                color: 'var(--text-secondary)',
              }}
            >
              {KIND_LABELS[result.detectedKind]}
            </span>
          </div>
          <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            {result.summary}
          </p>
        </div>

        <div
          ref={actionsBarRef}
          role="toolbar"
          aria-label="Generated diagram actions"
          {...getFocusgroupAttr('horizontal')}
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            onClick={handleCopyMermaid}
            className="ac-toolbar-btn inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Copy Mermaid</span>
          </button>

          <button
            type="button"
            onClick={onOpenInMermaid}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            style={{ background: 'var(--accent-primary)' }}
          >
            <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Open in Mermaid Studio</span>
          </button>

          <button
            type="button"
            onClick={canOpenFlow ? onOpenInFlow : undefined}
            aria-disabled={!canOpenFlow}
            title={
              canOpenFlow
                ? 'Load inferred nodes and edges into Visual Flow Canvas'
                : 'No Flow Canvas nodes available for this diagram'
            }
            className="ac-toolbar-btn inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
          >
            <Network className="h-3.5 w-3.5" style={{ color: 'var(--accent-cyan)' }} aria-hidden="true" />
            <span>Open in Flow Canvas</span>
          </button>
        </div>
      </div>

      {/* Warnings Banner */}
      {result.warnings.length > 0 && (
        <div
          role="status"
          className="flex flex-col gap-1 border-b px-4 py-2 text-xs"
          style={{
            background: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--accent-amber)',
          }}
        >
          {result.warnings.map((warning) => (
            <div key={warning} className="flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{warning}</span>
            </div>
          ))}
        </div>
      )}

      {/* Preview Tabs */}
      <div
        className="flex items-center justify-between gap-2 border-b px-4 py-1.5"
        style={{
          background: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-1" role="tablist" aria-label="Result view">
          {(
            [
              { id: 'preview', label: 'Live Preview', icon: Eye },
              { id: 'code', label: 'Mermaid Code', icon: Code2 },
              {
                id: 'components',
                label: `Components (${result.nodes.length})`,
                icon: Layers,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors"
                style={
                  selected
                    ? {
                        background: 'var(--accent-soft)',
                        color: 'var(--accent-primary)',
                      }
                    : {
                        color: 'var(--text-secondary)',
                      }
                }
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {(isGenerating || isRenderingSvg) && (
          <span
            className="inline-flex items-center gap-1 text-[11px]"
            style={{ color: 'var(--text-muted)' }}
          >
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
            <span>{isGenerating ? 'Generating…' : 'Rendering…'}</span>
          </span>
        )}
      </div>

      {/* Tab Body */}
      <div className="ac-scroll min-h-0 flex-1 overflow-auto p-4">
        {activeTab === 'preview' && (
          <div className="flex h-full min-h-[260px] flex-col gap-3">
            {renderError && (
              <div
                role="alert"
                className="rounded-xl border px-3.5 py-2.5 text-xs"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: 'var(--accent-rose)',
                  color: 'var(--accent-rose)',
                }}
              >
                Mermaid preview warning: {renderError}
              </div>
            )}

            <div
              className="flex min-h-[240px] flex-1 items-center justify-center overflow-auto rounded-2xl border p-5"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div
                ref={svgHostRef}
                data-testid="ai-mermaid-svg-frame"
                className="flex max-w-full items-center justify-center [&>svg]:h-auto [&>svg]:max-w-full"
              />
            </div>

            {result.nodes.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {result.nodes.slice(0, 12).map((node) => {
                  const catalog = ARCH_CATALOG_BY_KIND[node.data.kind];
                  return (
                    <span
                      key={node.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium"
                      style={{
                        background: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: catalog.accent }}
                        aria-hidden="true"
                      />
                      <span>{node.data.label}</span>
                      <span
                        className="font-mono text-[9px] uppercase"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {catalog.shortTag}
                      </span>
                    </span>
                  );
                })}
                {result.nodes.length > 12 && (
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    +{result.nodes.length - 12} more
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'code' && (
          <pre
            data-testid="ai-mermaid-code"
            className="ac-scroll overflow-x-auto rounded-2xl border p-4 font-mono text-xs leading-relaxed"
            style={{
              background: 'var(--bg-code)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <code>{result.mermaidCode}</code>
          </pre>
        )}

        {activeTab === 'components' && (
          <AiComponentsList nodes={result.nodes} edges={result.edges} />
        )}
      </div>
    </div>
  );
}
