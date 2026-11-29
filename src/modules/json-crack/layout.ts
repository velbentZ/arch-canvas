import dagre from '@dagrejs/dagre';
import type {
  JsonGraphEdgeData,
  JsonGraphNodeData,
  JsonLayoutOptions,
  LayoutedJsonGraph,
} from './types';

export function computeNodeDimensions(
  node: Pick<JsonGraphNodeData, 'title' | 'rows'>,
): { width: number; height: number } {
  const longestRow = node.rows.reduce(
    (longest, row) => Math.max(longest, row.key.length + row.valuePreview.length),
    0,
  );
  const width = Math.max(node.title.length * 7 + 80, longestRow * 7 + 36);
  return {
    width: Math.max(210, Math.min(340, width)),
    height: 34 + 24 * Math.max(1, node.rows.length),
  };
}

function findHiddenNodes(edges: JsonGraphEdgeData[], collapsedIds: ReadonlySet<string>) {
  const hidden = new Set<string>();
  const counts = new Map<string, number>();
  if (collapsedIds.size === 0) return { hidden, counts };

  const children = new Map<string, string[]>();
  for (const { source, target } of edges) {
    const outgoing = children.get(source);
    if (outgoing) outgoing.push(target);
    else children.set(source, [target]);
  }

  for (const id of collapsedIds) {
    const descendants = new Set<string>();
    const pending = [id];
    while (pending.length) {
      for (const child of children.get(pending.pop()!) ?? []) {
        if (child === id || descendants.has(child)) continue;
        descendants.add(child);
        hidden.add(child);
        pending.push(child);
      }
    }
    counts.set(id, descendants.size);
  }
  return { hidden, counts };
}

export function layoutJsonGraph(
  nodes: JsonGraphNodeData[],
  edges: JsonGraphEdgeData[],
  options: JsonLayoutOptions,
): LayoutedJsonGraph {
  const ids = new Set(nodes.map((node) => node.id));
  const knownEdges = edges.filter(({ source, target }) => ids.has(source) && ids.has(target));
  const { hidden, counts } = findHiddenNodes(knownEdges, options.collapsedIds);
  const visibleNodes = nodes.filter(({ id }) => !hidden.has(id));
  const visibleEdges = knownEdges.filter(({ source, target }) => !hidden.has(source) && !hidden.has(target));

  const graph = new dagre.graphlib.Graph({ multigraph: true });
  graph.setGraph({
    rankdir: options.direction,
    ranksep: options.direction === 'LR' ? 96 : 72,
    nodesep: 36,
  });

  const data = visibleNodes.map((node) => {
    const dimensions = computeNodeDimensions(node);
    graph.setNode(node.id, dimensions);
    return {
      ...node,
      ...dimensions,
      isCollapsed: options.collapsedIds.has(node.id),
      hiddenDescendantCount: counts.get(node.id) ?? 0,
      isMatch: options.matchedIds?.has(node.id) ?? false,
      isActiveMatch: options.activeMatchId === node.id,
    };
  });
  for (const edge of visibleEdges) graph.setEdge(edge.source, edge.target, {}, edge.id);

  if (visibleNodes.length) dagre.layout(graph);

  return {
    nodes: data.map((node) => {
      const { x, y } = graph.node(node.id);
      return {
        id: node.id,
        type: 'jsonNode',
        position: { x: x - node.width / 2, y: y - node.height / 2 },
        data: node,
      };
    }),
    edges: visibleEdges,
    visibleNodeCount: visibleNodes.length,
  };
}
