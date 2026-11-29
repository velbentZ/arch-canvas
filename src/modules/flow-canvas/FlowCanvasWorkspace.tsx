import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
} from '@xyflow/react';
import { useCallback, useMemo, useRef, useState, type DragEvent } from 'react';
import { DEFAULT_FLOW_EDGES, DEFAULT_FLOW_NODES } from '../../core/defaults';
import {
  copyTextToClipboard,
  exportElementToPng,
  exportElementToSvg,
  sanitizeFilename,
} from '../../core/exportUtils';
import { useWorkbench } from '../../core/store';
import type {
  ArchNodeKind,
  FlowArchEdge,
  FlowArchNode,
  FlowArchNodeData,
} from '../../core/types';
import { ArchNode, FlowDirectionContext } from './ArchNode';
import { ARCH_CATALOG_BY_KIND, createArchNode } from './catalog';
import { ARCH_DRAG_MIME, ComponentPalette } from './ComponentPalette';
import { FlowToolbar } from './FlowToolbar';
import { layoutFlowArchitecture } from './layout';
import { NodeInspector } from './NodeInspector';
import { exportFlowToMermaid } from './toMermaid';

const nodeTypes = {
  archNode: ArchNode,
};

function toStoredNodes(nodes: Node<FlowArchNodeData>[]): FlowArchNode[] {
  return nodes.map((n) => ({
    id: n.id,
    type: 'archNode',
    position: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
    data: { ...n.data },
  }));
}

function toStoredEdges(edges: Edge[]): FlowArchEdge[] {
  return edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    label: typeof e.label === 'string' && e.label.length > 0 ? e.label : undefined,
    animated: Boolean(e.animated) || undefined,
  }));
}

function FlowCanvasInner() {
  const { doc, resolvedTheme, updateFlowCanvas, openInMermaidStudio, pushToast } = useWorkbench();
  const { nodes, edges, direction } = doc.flowCanvas;
  const { fitView, screenToFlowPosition } = useReactFlow();

  const canvasRef = useRef<HTMLDivElement>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState('');

  const rfNodes = useMemo<Node<FlowArchNodeData>[]>(
    () =>
      nodes.map((node) => ({
        id: node.id,
        type: 'archNode',
        position: node.position,
        data: node.data,
        selected: node.id === selectedNodeId,
      })),
    [nodes, selectedNodeId]
  );

  const rfEdges = useMemo<Edge[]>(
    () =>
      edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        label: edge.label,
        animated: edge.animated,
        selected: edge.id === selectedEdgeId,
        type: 'smoothstep',
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: 16,
          height: 16,
          color: edge.id === selectedEdgeId ? 'var(--accent-primary)' : 'var(--border-strong)',
        },
        style: {
          stroke: edge.id === selectedEdgeId ? 'var(--accent-primary)' : 'var(--border-strong)',
          strokeWidth: edge.id === selectedEdgeId ? 2.2 : 1.7,
        },
        labelStyle: { fill: 'var(--text-primary)', fontSize: 11, fontWeight: 500 },
        labelBgStyle: { fill: 'var(--bg-surface)', fillOpacity: 0.92 },
      })),
    [edges, selectedEdgeId]
  );

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );

  const selectedEdge = useMemo(
    () => edges.find((e) => e.id === selectedEdgeId) ?? null,
    [edges, selectedEdgeId]
  );

  const handleNodesChange = useCallback(
    (changes: NodeChange<Node<FlowArchNodeData>>[]) => {
      const next = applyNodeChanges(changes, rfNodes);
      const selected = next.find((n) => n.selected);
      if (changes.some((c) => c.type === 'select')) {
        setSelectedNodeId(selected?.id ?? null);
        if (selected) setSelectedEdgeId(null);
      }
      if (changes.some((c) => c.type !== 'select' && c.type !== 'dimensions')) {
        updateFlowCanvas({ nodes: toStoredNodes(next) });
      }
    },
    [rfNodes, updateFlowCanvas]
  );

  const handleEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      const next = applyEdgeChanges(changes, rfEdges);
      const selected = next.find((e) => e.selected);
      if (changes.some((c) => c.type === 'select')) {
        setSelectedEdgeId(selected?.id ?? null);
        if (selected) setSelectedNodeId(null);
      }
      if (changes.some((c) => c.type !== 'select')) {
        updateFlowCanvas({ edges: toStoredEdges(next) });
      }
    },
    [rfEdges, updateFlowCanvas]
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      const nextEdge: Edge = {
        id: `e-${connection.source}-${connection.target}-${Date.now().toString(36)}`,
        source: connection.source,
        target: connection.target,
        label: 'Request',
      };
      const nextEdges = addEdge(nextEdge, rfEdges);
      updateFlowCanvas({ edges: toStoredEdges(nextEdges) });
      setSelectedEdgeId(nextEdge.id);
      setSelectedNodeId(null);
      setLiveStatus('Connected architecture nodes');
    },
    [rfEdges, updateFlowCanvas]
  );

  const handleAddNode = useCallback(
    (kind: ArchNodeKind, position?: { x: number; y: number }) => {
      const offset = nodes.length * 28;
      const fallbackPos = { x: 140 + (offset % 260), y: 120 + (offset % 200) };
      const nextNode = createArchNode(kind, position ?? fallbackPos, nodes);
      updateFlowCanvas({ nodes: [...nodes, nextNode] });
      setSelectedNodeId(nextNode.id);
      setSelectedEdgeId(null);
      setLiveStatus(`Added ${nextNode.data.label}`);
      pushToast({ title: `Added ${ARCH_CATALOG_BY_KIND[kind].label}`, tone: 'info' });
    },
    [nodes, updateFlowCanvas, pushToast]
  );

  const handleDragOver = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      const rawKind = event.dataTransfer.getData(ARCH_DRAG_MIME) as ArchNodeKind;
      if (!rawKind || !(rawKind in ARCH_CATALOG_BY_KIND)) return;
      handleAddNode(rawKind, screenToFlowPosition({ x: event.clientX, y: event.clientY }));
    },
    [screenToFlowPosition, handleAddNode]
  );

  const handleUpdateNode = useCallback(
    (nodeId: string, patch: Partial<FlowArchNodeData>) => {
      updateFlowCanvas({
        nodes: nodes.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n)),
      });
    },
    [nodes, updateFlowCanvas]
  );

  const handleDuplicateNode = useCallback(
    (nodeId: string) => {
      const source = nodes.find((n) => n.id === nodeId);
      if (!source) return;
      const copy = createArchNode(
        source.data.kind,
        { x: source.position.x + 48, y: source.position.y + 48 },
        nodes
      );
      copy.data = { ...source.data, label: `${source.data.label} Copy` };
      updateFlowCanvas({ nodes: [...nodes, copy] });
      setSelectedNodeId(copy.id);
      setLiveStatus(`Duplicated ${source.data.label}`);
    },
    [nodes, updateFlowCanvas]
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      updateFlowCanvas({
        nodes: nodes.filter((n) => n.id !== nodeId),
        edges: edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
      });
      setSelectedNodeId(null);
      setLiveStatus('Deleted node');
    },
    [nodes, edges, updateFlowCanvas]
  );

  const handleUpdateEdge = useCallback(
    (edgeId: string, patch: Partial<Pick<FlowArchEdge, 'label' | 'animated'>>) => {
      updateFlowCanvas({
        edges: edges.map((e) => (e.id === edgeId ? { ...e, ...patch } : e)),
      });
    },
    [edges, updateFlowCanvas]
  );

  const handleDeleteEdge = useCallback(
    (edgeId: string) => {
      updateFlowCanvas({ edges: edges.filter((e) => e.id !== edgeId) });
      setSelectedEdgeId(null);
      setLiveStatus('Deleted connection');
    },
    [edges, updateFlowCanvas]
  );

  const handleAutoLayout = useCallback(
    (targetDirection = direction) => {
      const aligned = layoutFlowArchitecture(nodes, edges, { direction: targetDirection });
      updateFlowCanvas({ nodes: aligned, direction: targetDirection });
      setLiveStatus(`Auto-aligned architecture (${targetDirection})`);
      window.requestAnimationFrame(() => fitView({ padding: 0.18, duration: 240 }));
      pushToast({ title: `Auto-aligned (${targetDirection})`, tone: 'success' });
    },
    [direction, nodes, edges, updateFlowCanvas, fitView, pushToast]
  );

  const handleCopyMermaid = useCallback(async () => {
    const code = exportFlowToMermaid(nodes, edges, { direction });
    const ok = await copyTextToClipboard(code);
    setLiveStatus(ok ? 'Mermaid flowchart copied' : 'Copy failed');
    pushToast({
      title: ok ? 'Copied Mermaid flowchart' : 'Clipboard unavailable',
      tone: ok ? 'success' : 'warning',
    });
  }, [nodes, edges, direction, pushToast]);

  const handleOpenInMermaid = useCallback(() => {
    const code = exportFlowToMermaid(nodes, edges, { direction });
    openInMermaidStudio(code, 'flow-export');
    pushToast({
      title: 'Opened in Mermaid Studio',
      description: 'Architecture graph exported as Mermaid flowchart.',
      tone: 'success',
    });
  }, [nodes, edges, direction, openInMermaidStudio, pushToast]);

  const handleExportImage = useCallback(
    async (kind: 'png' | 'svg') => {
      if (!canvasRef.current) return;
      const bg = resolvedTheme === 'dark' ? '#0c0e14' : '#f6f7fb';
      const filename = `${sanitizeFilename(doc.name)}-architecture.${kind}`;
      try {
        if (kind === 'png') await exportElementToPng(canvasRef.current, filename, bg);
        else await exportElementToSvg(canvasRef.current, filename, bg);
        setLiveStatus(`Exported ${filename}`);
        pushToast({ title: `Exported ${kind.toUpperCase()}`, description: filename, tone: 'success' });
      } catch (err) {
        pushToast({
          title: 'Export failed',
          description: err instanceof Error ? err.message : 'Unable to capture architecture canvas.',
          tone: 'error',
        });
      }
    },
    [doc.name, resolvedTheme, pushToast]
  );

  const handleResetSample = useCallback(() => {
    updateFlowCanvas({
      nodes: DEFAULT_FLOW_NODES.map((n) => ({ ...n, position: { ...n.position }, data: { ...n.data } })),
      edges: DEFAULT_FLOW_EDGES.map((e) => ({ ...e })),
      direction: 'LR',
    });
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    pushToast({ title: 'Restored sample architecture', tone: 'info' });
  }, [updateFlowCanvas, pushToast]);

  return (
    <section
      aria-label="Visual Architecture Flow Canvas"
      className="flex h-full w-full flex-col overflow-hidden md:flex-row"
    >
      <ComponentPalette onAddNode={(kind) => handleAddNode(kind)} />

      <div ref={canvasRef} className="relative min-h-0 flex-1" onDragOver={handleDragOver} onDrop={handleDrop}>
        <FlowDirectionContext.Provider value={direction}>
          <ReactFlow
            nodes={rfNodes}
            edges={rfEdges}
            nodeTypes={nodeTypes}
            onNodesChange={handleNodesChange}
            onEdgesChange={handleEdgesChange}
            onConnect={handleConnect}
            onPaneClick={() => {
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
            }}
            fitView
            minZoom={0.2}
            maxZoom={2}
            deleteKeyCode={['Backspace', 'Delete']}
            proOptions={{ hideAttribution: true }}
          >
            <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="var(--canvas-dot)" />
            <Controls />
            <MiniMap
              pannable
              zoomable
              nodeColor={() => 'var(--accent-primary)'}
              maskColor={resolvedTheme === 'dark' ? 'rgb(12 14 20 / 0.7)' : 'rgb(246 247 251 / 0.7)'}
            />
            <Panel position="top-left" data-export-ignore="true">
              <FlowToolbar
                direction={direction}
                onToggleDirection={() => handleAutoLayout(direction === 'LR' ? 'TB' : 'LR')}
                onAutoLayout={() => handleAutoLayout(direction)}
                onFitView={() => fitView({ padding: 0.18, duration: 240 })}
                onCopyMermaid={handleCopyMermaid}
                onOpenInMermaid={handleOpenInMermaid}
                onExportPng={() => handleExportImage('png')}
                onExportSvg={() => handleExportImage('svg')}
              />
            </Panel>
          </ReactFlow>
        </FlowDirectionContext.Provider>
      </div>

      <NodeInspector
        selectedNode={selectedNode}
        selectedEdge={selectedEdge}
        nodeCount={nodes.length}
        edgeCount={edges.length}
        direction={direction}
        onUpdateNode={handleUpdateNode}
        onDuplicateNode={handleDuplicateNode}
        onDeleteNode={handleDeleteNode}
        onUpdateEdge={handleUpdateEdge}
        onDeleteEdge={handleDeleteEdge}
        onOpenInMermaid={handleOpenInMermaid}
        onResetSample={handleResetSample}
      />

      <p role="status" className="sr-only">
        {liveStatus}
      </p>
    </section>
  );
}

export function FlowCanvasWorkspace() {
  return (
    <ReactFlowProvider>
      <FlowCanvasInner />
    </ReactFlowProvider>
  );
}
