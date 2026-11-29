import dagre from '@dagrejs/dagre';
import type { FlowArchEdge, FlowArchNode, LayoutDirection } from '../../core/types';

export interface FlowLayoutOptions {
  direction: LayoutDirection;
  nodeWidth?: number;
  nodeHeight?: number;
  ranksep?: number;
  nodesep?: number;
}

const MARGIN = 40;

export function estimateArchNodeSize(node: FlowArchNode): { width: number; height: number } {
  const subtitle = node.data.subtitle?.trim() ?? '';
  const longestLine = Math.max(node.data.label.length, subtitle.length);
  return {
    width: Math.max(190, Math.min(260, 100 + longestLine * 7)),
    height: subtitle ? 92 : 76,
  };
}

export function layoutFlowArchitecture(
  nodes: readonly FlowArchNode[],
  edges: readonly FlowArchEdge[],
  options: FlowLayoutOptions,
): FlowArchNode[] {
  if (nodes.length === 0) return [];

  const graph = new dagre.graphlib.Graph({ multigraph: true });
  graph.setGraph({
    rankdir: options.direction,
    nodesep: options.nodesep ?? 56,
    ranksep: options.ranksep ?? 96,
    marginx: MARGIN,
    marginy: MARGIN,
  });

  // Use internal indices so imported IDs cannot collide with Graphlib's internal keys.
  const graphIds = new Map<string, string>();
  nodes.forEach((node, index) => {
    const id = String(index);
    const { width, height } = estimateArchNodeSize(node);
    graphIds.set(node.id, id);
    graph.setNode(id, { width: options.nodeWidth ?? width, height: options.nodeHeight ?? height });
  });

  edges.forEach(({ source, target }, index) => {
    const from = graphIds.get(source);
    const to = graphIds.get(target);
    if (from !== undefined && to !== undefined) graph.setEdge(from, to, {}, String(index));
  });
  dagre.layout(graph);

  let minX = MARGIN;
  let minY = MARGIN;
  const positions = nodes.map((_, index) => {
    const { x, y, width, height } = graph.node(String(index));
    // Dagre positions centers; React Flow positions the top-left corner.
    const position = { x: x - width / 2, y: y - height / 2 };
    minX = Math.min(minX, position.x);
    minY = Math.min(minY, position.y);
    return position;
  });

  return nodes.map((node, index) => ({
    ...node,
    data: { ...node.data },
    position: {
      x: Math.round(positions[index].x + (MARGIN - minX)),
      y: Math.round(positions[index].y + (MARGIN - minY)),
    },
  }));
}
