import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  copyTextToClipboard,
  exportElementToPng,
  exportElementToSvg,
  sanitizeFilename,
} from '../../core/exportUtils';
import { useWorkbench } from '../../core/store';
import { JsonCodeEditor } from './JsonCodeEditor';
import { JsonNodeCard, JsonNodeCallbacksContext } from './JsonNodeCard';
import { JsonToolbar } from './JsonToolbar';
import { layoutJsonGraph } from './layout';
import { convertFormat, formatSource, parseDataToGraph } from './parser';
import { searchJsonGraph } from './search';
import type { DataFormat, JsonGraphNodeData } from './types';

const nodeTypes = {
  jsonNode: JsonNodeCard,
};

function JsonCrackCanvasInner() {
  const { doc, resolvedTheme, updateJsonCrack, pushToast } = useWorkbench();
  const { source, format, direction } = doc.jsonCrack;
  const { fitView, setCenter } = useReactFlow();
  const canvasRef = useRef<HTMLDivElement>(null);

  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);
  const [lastCopiedPath, setLastCopiedPath] = useState<string | null>(null);

  const parsed = useMemo(() => parseDataToGraph(source), [source]);

  // Keep detected format synced when input parses validly
  useEffect(() => {
    if (parsed.ok && parsed.format !== format) {
      updateJsonCrack({ format: parsed.format });
    }
  }, [parsed, format, updateJsonCrack]);

  // Retain last valid graph while user is mid-edit with a temporary syntax error
  const lastValidRef = useRef(parsed.ok ? parsed : null);
  if (parsed.ok) {
    lastValidRef.current = parsed;
  }
  const activeGraph = parsed.ok ? parsed : lastValidRef.current;

  const matchedIds = useMemo(() => {
    if (!activeGraph || !searchQuery.trim()) return [];
    return searchJsonGraph(activeGraph.nodes, searchQuery);
  }, [activeGraph, searchQuery]);

  const safeMatchIndex = matchedIds.length > 0 ? activeMatchIndex % matchedIds.length : 0;
  const activeMatchId = matchedIds.length > 0 ? matchedIds[safeMatchIndex] : null;

  const layouted = useMemo(() => {
    if (!activeGraph) {
      return { nodes: [], edges: [], visibleNodeCount: 0 };
    }
    return layoutJsonGraph(activeGraph.nodes, activeGraph.edges, {
      direction,
      collapsedIds,
      matchedIds: new Set(matchedIds),
      activeMatchId,
    });
  }, [activeGraph, direction, collapsedIds, matchedIds, activeMatchId]);

  const rfNodes = useMemo<Node<JsonGraphNodeData>[]>(
    () =>
      layouted.nodes.map((node) => ({
        id: node.id,
        type: 'jsonNode',
        position: node.position,
        data: node.data,
      })),
    [layouted.nodes]
  );

  const rfEdges = useMemo<Edge[]>(
    () =>
      layouted.edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        label: edge.label,
        type: 'smoothstep',
        style: { stroke: 'var(--border-strong)', strokeWidth: 1.5 },
        labelStyle: {
          fill: 'var(--text-secondary)',
          fontSize: 10,
          fontFamily: 'var(--font-mono)',
        },
        labelBgStyle: {
          fill: 'var(--bg-surface)',
          fillOpacity: 0.9,
        },
      })),
    [layouted.edges]
  );

  // Center viewport on active search match (and auto-expand if match is inside a collapsed branch)
  useEffect(() => {
    if (!activeMatchId) return;
    const matchNode = layouted.nodes.find((n) => n.id === activeMatchId);
    if (!matchNode) {
      if (collapsedIds.size > 0) {
        setCollapsedIds(new Set());
      }
      return;
    }
    const container = canvasRef.current;
    if (!container || container.clientWidth === 0 || container.clientHeight === 0) {
      return;
    }
    setCenter(
      matchNode.position.x + matchNode.data.width / 2,
      matchNode.position.y + matchNode.data.height / 2,
      { zoom: 1, duration: 280 }
    );
  }, [activeMatchId, collapsedIds.size, layouted.nodes, setCenter]);

  const handleToggleCollapse = useCallback((nodeId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  }, []);

  const handleCopyPath = useCallback(
    async (jsonPath: string) => {
      const copied = await copyTextToClipboard(jsonPath);
      setLastCopiedPath(jsonPath);
      pushToast({
        title: copied ? 'Copied JSONPath' : 'JSONPath selected',
        description: jsonPath,
        tone: copied ? 'success' : 'info',
      });
    },
    [pushToast]
  );

  const handleConvertFormat = useCallback(
    (target: DataFormat) => {
      const res = convertFormat(source, target);
      if (!res.ok) {
        pushToast({
          title: 'Conversion failed',
          description: res.error.message,
          tone: 'error',
        });
        return;
      }
      updateJsonCrack({ source: res.text, format: target });
      pushToast({
        title: `Converted to ${target.toUpperCase()}`,
        tone: 'success',
      });
    },
    [source, updateJsonCrack, pushToast]
  );

  const handleFormatSource = useCallback(() => {
    const activeFormat = parsed.ok ? parsed.format : format;
    const res = formatSource(source, activeFormat);
    if (!res.ok) {
      pushToast({
        title: 'Cannot format invalid syntax',
        description: res.error.message,
        tone: 'error',
      });
      return;
    }
    updateJsonCrack({ source: res.text, format: activeFormat });
    pushToast({ title: 'Formatted document', tone: 'success' });
  }, [source, parsed, format, updateJsonCrack, pushToast]);

  const handleCollapseAll = useCallback(() => {
    if (!activeGraph) return;
    // Collapse all non-root nodes that have children so root stays readable
    const toCollapse = activeGraph.nodes
      .filter((n) => n.jsonPath !== '$' && n.childCount > 0)
      .map((n) => n.id);
    setCollapsedIds(new Set(toCollapse));
  }, [activeGraph]);

  const handleExport = useCallback(
    async (kind: 'png' | 'svg') => {
      if (!canvasRef.current) return;
      const bg = resolvedTheme === 'dark' ? '#0c0e14' : '#f6f7fb';
      const filename = `${sanitizeFilename(doc.name)}-json-graph.${kind}`;
      try {
        if (kind === 'png') {
          await exportElementToPng(canvasRef.current, filename, bg);
        } else {
          await exportElementToSvg(canvasRef.current, filename, bg);
        }
        pushToast({
          title: `Exported ${kind.toUpperCase()}`,
          description: filename,
          tone: 'success',
        });
      } catch (err) {
        pushToast({
          title: 'Export failed',
          description: err instanceof Error ? err.message : 'Unable to capture graph image.',
          tone: 'error',
        });
      }
    },
    [doc.name, resolvedTheme, pushToast]
  );

  const callbacksValue = useMemo(
    () => ({
      direction,
      onToggleCollapse: handleToggleCollapse,
      onCopyPath: handleCopyPath,
    }),
    [direction, handleToggleCollapse, handleCopyPath]
  );

  return (
    <section
      aria-label="JSON / YAML Crack Studio"
      className="flex h-full w-full flex-col overflow-hidden md:flex-row"
    >
      <JsonCodeEditor
        source={source}
        format={parsed.ok ? parsed.format : format}
        error={parsed.ok ? null : parsed.error}
        nodeCount={activeGraph?.stats.nodeCount ?? 0}
        maxDepth={activeGraph?.stats.maxDepth ?? 0}
        onChangeSource={(next) => updateJsonCrack({ source: next })}
        onConvertFormat={handleConvertFormat}
        onFormatSource={handleFormatSource}
        onLoadPreset={(preset, nextFormat) => {
          setCollapsedIds(new Set());
          updateJsonCrack({ source: preset, format: nextFormat });
        }}
      />

      <div ref={canvasRef} className="relative min-h-0 flex-1">
        <JsonNodeCallbacksContext.Provider value={callbacksValue}>
          <ReactFlow
            nodes={rfNodes}
            edges={rfEdges}
            nodeTypes={nodeTypes}
            fitView
            minZoom={0.15}
            maxZoom={2}
            nodesDraggable={false}
            nodesConnectable={false}
            proOptions={{ hideAttribution: true }}
          >
            <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="var(--canvas-dot)" />
            <Controls showInteractive={false} />
            <MiniMap
              pannable
              zoomable
              nodeColor={() => 'var(--accent-primary)'}
              maskColor={resolvedTheme === 'dark' ? 'rgb(12 14 20 / 0.7)' : 'rgb(246 247 251 / 0.7)'}
            />
            <Panel position="top-left">
              <JsonToolbar
                query={searchQuery}
                matchCount={matchedIds.length}
                activeMatchIndex={safeMatchIndex}
                direction={direction}
                hasCollapsed={collapsedIds.size > 0}
                onQueryChange={(val) => {
                  setSearchQuery(val);
                  setActiveMatchIndex(0);
                }}
                onPrevMatch={() =>
                  setActiveMatchIndex((i) =>
                    matchedIds.length ? (i - 1 + matchedIds.length) % matchedIds.length : 0
                  )
                }
                onNextMatch={() =>
                  setActiveMatchIndex((i) => (matchedIds.length ? (i + 1) % matchedIds.length : 0))
                }
                onToggleDirection={() =>
                  updateJsonCrack({ direction: direction === 'LR' ? 'TB' : 'LR' })
                }
                onExpandAll={() => setCollapsedIds(new Set())}
                onCollapseAll={handleCollapseAll}
                onFitView={() => fitView({ padding: 0.16, duration: 240 })}
                onExportPng={() => handleExport('png')}
                onExportSvg={() => handleExport('svg')}
              />
            </Panel>

            {lastCopiedPath && (
              <Panel position="bottom-left" data-export-ignore="true">
                <div
                  className="rounded-lg border px-2.5 py-1 text-[11px]"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-secondary)',
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  Path: <span style={{ color: 'var(--accent-primary)' }}>{lastCopiedPath}</span>
                </div>
              </Panel>
            )}
          </ReactFlow>
        </JsonNodeCallbacksContext.Provider>
      </div>
    </section>
  );
}

export function JsonCrackWorkspace() {
  return (
    <ReactFlowProvider>
      <JsonCrackCanvasInner />
    </ReactFlowProvider>
  );
}
