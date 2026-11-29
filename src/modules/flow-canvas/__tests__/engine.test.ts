import { describe, expect, it } from 'vitest';
import { DEFAULT_FLOW_EDGES, DEFAULT_FLOW_NODES } from '../../../core/defaults';
import type { ArchNodeKind, FlowArchEdge, FlowArchNode } from '../../../core/types';
import { estimateArchNodeSize, layoutFlowArchitecture } from '../layout';
import {
  escapeMermaidLabel,
  exportFlowToMermaid,
  formatArchNodeMermaid,
  sanitizeMermaidId,
} from '../toMermaid';

function node(id: string, data: Partial<FlowArchNode['data']> = {}): FlowArchNode {
  return {
    id,
    type: 'archNode',
    position: { x: -12.5, y: -30 },
    data: { label: id, kind: 'service', ...data },
  };
}

function edge(source: string, target: string, label?: string, animated?: boolean): FlowArchEdge {
  return { id: `${source}-${target}`, source, target, label, animated };
}

describe('estimateArchNodeSize', () => {
  it('sizes cards within bounds and adds height for a subtitle', () => {
    const short = estimateArchNodeSize(node('API'));
    expect(short).toEqual({ width: 190, height: 76 });
    expect(estimateArchNodeSize(node('API', { subtitle: 'A long subtitle '.repeat(20) })))
      .toEqual({ width: 260, height: 92 });
    expect(estimateArchNodeSize(node('API', { label: 'A long label '.repeat(20) })).width)
      .toBeGreaterThan(short.width);
  });
});

describe('layoutFlowArchitecture', () => {
  it('returns an empty array for an empty graph', () => {
    expect(layoutFlowArchitecture([], [edge('a', 'b')], { direction: 'LR' })).toEqual([]);
  });

  it.each([['LR', 'x'], ['TB', 'y']] as const)('ranks upstream first in %s', (direction, axis) => {
    const [upstream, downstream] = layoutFlowArchitecture([node('a'), node('b')], [edge('a', 'b')], {
      direction,
    });
    expect(upstream.position[axis]).toBeLessThan(downstream.position[axis]);
  });

  it.each([['LR', 'x', 200], ['TB', 'y', 100]] as const)(
    'honors card dimensions and spacing overrides in %s',
    (direction, axis, rankSize) => {
      const [a, b, isolated] = layoutFlowArchitecture([node('a'), node('b'), node('isolated')],
        [edge('a', 'b')], { direction, nodeWidth: 200, nodeHeight: 100, ranksep: 30, nodesep: 20 });
      const crossAxis = axis === 'x' ? 'y' : 'x';
      const crossSize = axis === 'x' ? 100 : 200;
      expect(b.position[axis] - a.position[axis]).toBe(rankSize + 30);
      expect(Math.abs(a.position[crossAxis] - isolated.position[crossAxis])).toBe(crossSize + 20);
    },
  );

  it('positions nodes in separate components and isolated nodes', () => {
    const nodes = ['a', 'b', 'c', 'd', 'isolated'].map((id) => node(id));
    const result = layoutFlowArchitecture(nodes, [edge('a', 'b'), edge('c', 'd')], { direction: 'LR' });
    expect(result.map(({ id }) => id)).toEqual(['a', 'b', 'c', 'd', 'isolated']);
    expect(new Set(result.map(({ position: { x, y } }) => `${x},${y}`)).size).toBe(nodes.length);
  });

  it('lays out a cycle with normalized integer coordinates', () => {
    const result = layoutFlowArchitecture([node('a'), node('b'), node('c')],
      [edge('a', 'b'), edge('b', 'c'), edge('c', 'a')], { direction: 'TB', nodesep: 56.5 });
    expect(result).toHaveLength(3);
    for (const { position: { x, y } } of result) {
      expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
      expect(x).toBeGreaterThanOrEqual(40);
      expect(y).toBeGreaterThanOrEqual(40);
    }
  });

  it('ignores edges with an unknown source or target', () => {
    const nodes = [node('a'), node('b')];
    const options = { direction: 'LR' } as const;
    const valid = [edge('a', 'b')];
    expect(layoutFlowArchitecture(nodes, [...valid, edge('missing', 'a'), edge('b', 'missing')], options))
      .toEqual(layoutFlowArchitecture(nodes, valid, options));
  });

  it('returns new node objects, positions, and data without mutating inputs', () => {
    const original = node('a', { subtitle: 'Read only', accent: '#123456' });
    Object.freeze(original.position);
    Object.freeze(original.data);
    const originalEdge = Object.freeze(edge('a', 'a'));
    const [result] = layoutFlowArchitecture(Object.freeze([Object.freeze(original)]),
      Object.freeze([originalEdge]), { direction: 'LR' });
    expect(result).not.toBe(original);
    expect(result.position).not.toBe(original.position);
    expect(result.data).not.toBe(original.data);
    expect(result.data).toEqual(original.data);
    expect(original.position).toEqual({ x: -12.5, y: -30 });
  });
});

describe('sanitizeMermaidId', () => {
  it.each([
    ['__api-/gateway!?__', 'api_gateway'], ['42', 'n_42'], ['???', 'n_'],
    ['end', 'n_end'], ['linkStyle', 'n_linkStyle'],
  ])('sanitizes %s to %s', (raw, expected) => {
    const ids = new Set<string>();
    expect(sanitizeMermaidId(raw, ids)).toBe(expected);
    expect(ids.has(expected)).toBe(true);
  });

  it('resolves collisions with both base IDs and numbered IDs', () => {
    const ids = new Set<string>(['api_gateway_2']);
    expect(sanitizeMermaidId('api-gateway', ids)).toBe('api_gateway');
    expect(sanitizeMermaidId('api gateway', ids)).toBe('api_gateway_3');
  });
});

describe('escapeMermaidLabel', () => {
  it('escapes quotes and keeps brackets and pipes inside the label', () => {
    expect(escapeMermaidLabel('say "[go] | stop"')).toBe('say &quot;[go] | stop&quot;');
  });

  it('flattens LF, CRLF, and CR line breaks', () => {
    expect(escapeMermaidLabel('a\nb\r\nc\rd')).toBe('a b c d');
  });

  it('escapes backticks and literal Mermaid entity markers', () => {
    expect(escapeMermaidLabel('`x` #quot;')).toBe('#96;x#96; #35;quot;');
  });
});

describe('formatArchNodeMermaid', () => {
  it.each<[ArchNodeKind, string]>([
    ['client', 'a(["Label"])'], ['external', 'a(["Label"])'], ['gateway', 'a[["Label"]]'],
    ['service', 'a["Label"]'], ['database', 'a[("Label")]'],
    ['redis', 'a{{"Label"}}'], ['mq', 'a{{"Label"}}'],
  ])('formats the %s shape', (kind, expected) => {
    expect(formatArchNodeMermaid('a', 'Label', kind)).toBe(expected);
  });
});

describe('exportFlowToMermaid', () => {
  it('includes nonblank subtitles by default and lets callers omit them', () => {
    const nodes = [node('a', { label: 'API', subtitle: 'Uses "TLS"' }), node('b', { subtitle: '  ' })];
    expect(exportFlowToMermaid(nodes, [])).toBe('flowchart LR\n    a["API<br/>Uses &quot;TLS&quot;"]\n    b["b"]');
    expect(exportFlowToMermaid(nodes, [], { direction: 'TB', includeSubtitles: false }))
      .toBe('flowchart TB\n    a["API"]\n    b["b"]');
  });

  it('emits declarations before valid solid and dotted edges, using unique endpoint IDs', () => {
    const nodes = [node('api-1'), node('api 1'), node('isolated')];
    const edges = [edge('api-1', 'api 1', '  [A] | "B"  '), edge('api 1', 'api-1', '  ', true),
      edge('missing', 'api-1'), edge('api 1', 'missing')];
    const expected = [
      'flowchart LR',
      '    api_1["api-1"]',
      '    api_1_2["api 1"]',
      '    isolated["isolated"]',
      '    api_1 -->|"[A] | &quot;B&quot;"| api_1_2',
      '    api_1_2 -.-> api_1',
    ];
    expect(exportFlowToMermaid(nodes, edges)).toBe(expected.join('\n'));
  });

  it('exports a placeholder in the selected direction for an empty graph', () => {
    expect(exportFlowToMermaid([], [edge('a', 'b')], { direction: 'TB' }))
      .toBe('flowchart TB\n    Empty["Add nodes to generate Mermaid diagram"]');
  });

  it('exports the default architecture deterministically', () => {
    const diagram = exportFlowToMermaid(DEFAULT_FLOW_NODES, DEFAULT_FLOW_EDGES);
    expect(diagram).toBe(exportFlowToMermaid(DEFAULT_FLOW_NODES, DEFAULT_FLOW_EDGES));
    expect(diagram.split('\n')).toHaveLength(14);
    expect(diagram).toContain('    db_1[("PostgreSQL<br/>Primary Store")]');
    expect(diagram).toContain('    client_1 -.->|"HTTPS"| gw_1');
  });

  it('produces valid Mermaid for the default graph and for labels with syntax characters', async () => {
    const { default: mermaid } = await import('mermaid');
    const tricky = '"[status] | `ping` #quot;"\r\nnext line';
    const nodes = [node('end', { label: tricky }), node('42', { subtitle: tricky })];
    await expect(mermaid.parse(exportFlowToMermaid(nodes, [edge('end', '42', tricky, true)])))
      .resolves.toMatchObject({ diagramType: 'flowchart-v2' });
    await expect(mermaid.parse(exportFlowToMermaid(DEFAULT_FLOW_NODES, DEFAULT_FLOW_EDGES)))
      .resolves.toMatchObject({ diagramType: 'flowchart-v2' });
  });

  it.each(['', '%%{init: {"theme":"dark"}}%%'])('parses the node label %j as text', async (label) => {
    const { default: mermaid } = await import('mermaid');
    const diagram = exportFlowToMermaid([node('a', { label })], []);
    await expect(mermaid.parse(diagram)).resolves.toMatchObject({ diagramType: 'flowchart-v2' });
  });

  it('produces valid edges when imported node IDs are Mermaid link keywords', async () => {
    const { default: mermaid } = await import('mermaid');
    const diagram = exportFlowToMermaid([node('href'), node('call')], [edge('href', 'call')]);
    await expect(mermaid.parse(diagram)).resolves.toMatchObject({ diagramType: 'flowchart-v2' });
  });
});
