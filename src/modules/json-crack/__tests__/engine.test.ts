import { describe, expect, it } from 'vitest';
import { computeNodeDimensions, layoutJsonGraph } from '../layout';
import { buildJsonPath, convertFormat, detectFormat, formatSource, parseDataToGraph } from '../parser';
import { searchJsonGraph } from '../search';

function graph(source: string) {
  const result = parseDataToGraph(source);
  if (!result.ok) throw new Error(result.error.message);
  return result;
}

describe('buildJsonPath', () => {
  it.each([
    ['name', '$.name'],
    ['_$name1', '$._$name1'],
    [0, '$[0]'],
    ['0', '$["0"]'],
    ['two words', '$["two words"]'],
    ['with.dot', '$["with.dot"]'],
    ['with-hyphen', '$["with-hyphen"]'],
    ['say "hi"', '$["say \\"hi\\""]'],
    ['', '$[""]'],
  ])('builds a path for %j', (key, path) => {
    expect(buildJsonPath('$', key)).toBe(path);
  });
});

describe('source parsing and formatting', () => {
  it.each([
    ['  {broken', 'json'],
    ['\n[broken', 'json'],
    [' 42 ', 'json'],
    ['"hello"', 'json'],
    ['false', 'json'],
    ['site: ArchCanvas', 'yaml'],
    ['- first\n- second', 'yaml'],
    ['plain scalar', 'yaml'],
  ])('detects the format of %j', (source, format) => {
    expect(detectFormat(source)).toBe(format);
  });

  it('honors an explicit format for YAML flow collections', () => {
    expect(parseDataToGraph('[apple, pear]', 'yaml')).toMatchObject({
      ok: true,
      format: 'yaml',
      value: ['apple', 'pear'],
    });
    expect(parseDataToGraph('[apple, pear]')).toMatchObject({ ok: false, format: 'json' });
  });

  it('parses YAML dates as leaf values with readable previews', () => {
    const parsed = graph('created: 2025-03-01\nfeatures:\n  - export\n  - search');
    expect(parsed.format).toBe('yaml');
    expect(parsed.value).toEqual({ created: new Date('2025-03-01'), features: ['export', 'search'] });
    expect(parsed.nodes[0].rows[0]).toMatchObject({
      key: 'created', valueKind: 'string', valuePreview: '2025-03-01T00:00:00.000Z',
    });
    expect(parsed.nodes[0].childCount).toBe(1);
  });

  it('round-trips a document between JSON and YAML', () => {
    const value = { app: 'demo', features: ['export', 'search'], active: true };
    const yaml = convertFormat(JSON.stringify(value), 'yaml');
    expect(yaml).toMatchObject({ ok: true, text: expect.stringContaining('app: demo') });
    if (!yaml.ok) throw new Error(yaml.error.message);
    expect(graph(yaml.text).value).toEqual(value);
    expect(convertFormat(yaml.text, 'json')).toEqual({ ok: true, text: JSON.stringify(value, null, 2) });
  });

  it('keeps YAML output recognizable when the value is also valid JSON', () => {
    const converted = convertFormat('true', 'yaml');
    if (!converted.ok) throw new Error(converted.error.message);
    expect(graph(converted.text)).toMatchObject({ format: 'yaml', value: true });
  });

  it('formats JSON and YAML using two-space indentation', () => {
    expect(formatSource('{"a":[1,2]}', 'json')).toEqual({
      ok: true, text: '{\n  "a": [\n    1,\n    2\n  ]\n}',
    });
    expect(formatSource('a: [1, 2]', 'yaml')).toEqual({ ok: true, text: 'a:\n  - 1\n  - 2\n' });
  });

  it('reports one-based coordinates for JSON syntax errors and incomplete input', () => {
    expect(parseDataToGraph('{\n  "a": 1,\n}')).toMatchObject({
      ok: false, format: 'json', error: { line: 3, column: 1 },
    });
    expect(formatSource('{\n  "a":', 'json')).toMatchObject({
      ok: false, error: { line: 2, column: 7 },
    });
  });

  it('reports one-based coordinates for YAML syntax errors during conversion', () => {
    expect(convertFormat('a: 1\na: 2', 'json')).toMatchObject({
      ok: false, error: { line: 2, column: 1, message: expect.stringMatching(/duplicated/i) },
    });
  });

  it.each(['', ' \n\t ', '# just a comment'])('returns a diagnostic for an empty document (%j)', (source) => {
    expect(parseDataToGraph(source)).toMatchObject({
      ok: false, error: { message: expect.stringMatching(/empty|no data/i) },
    });
  });
});

describe('graph construction', () => {
  it('links summary rows to child containers and keeps primitives inline', () => {
    const parsed = graph(`{
      "service": {"enabled":true,"port":443},
      "values": [null, {"name":"Ada"}, [1, 2], []],
      "empty": {},
      "hello world": "hi"
    }`);
    const byPath = new Map(parsed.nodes.map((node) => [node.jsonPath, node]));
    const [root, values, record, nestedArray] = ['$', '$.values', '$.values[1]', '$.values[2]']
      .map((path) => byPath.get(path)!);

    expect(root).toMatchObject({ id: 'node-root', title: 'root', jsonPath: '$', kind: 'object', childCount: 3 });
    expect(root.rows).toEqual([
      { key: 'service', valuePreview: '{2 keys}', valueKind: 'object', jsonPath: '$.service', childNodeId: byPath.get('$.service')!.id },
      { key: 'values', valuePreview: '[4 items]', valueKind: 'array', jsonPath: '$.values', childNodeId: values.id },
      { key: 'empty', valuePreview: '{0 keys}', valueKind: 'object', jsonPath: '$.empty', childNodeId: byPath.get('$.empty')!.id },
      { key: 'hello world', valuePreview: '"hi"', valueKind: 'string', jsonPath: '$["hello world"]' },
    ]);
    expect(values).toMatchObject({ kind: 'array', childCount: 3 });
    expect(values.rows).toEqual([
      { key: '[0]', valuePreview: 'null', valueKind: 'null', jsonPath: '$.values[0]' },
      { key: '[1]', valuePreview: '{1 key}', valueKind: 'object', jsonPath: '$.values[1]', childNodeId: record.id },
      { key: '[2]', valuePreview: '[2 items]', valueKind: 'array', jsonPath: '$.values[2]', childNodeId: nestedArray.id },
      { key: '[3]', valuePreview: '[0 items]', valueKind: 'array', jsonPath: '$.values[3]', childNodeId: byPath.get('$.values[3]')!.id },
    ]);
    expect(nestedArray.rows).toEqual([
      { key: '[0]', valuePreview: '1', valueKind: 'number', jsonPath: '$.values[2][0]' },
      { key: '[1]', valuePreview: '2', valueKind: 'number', jsonPath: '$.values[2][1]' },
    ]);
    expect(parsed.edges).toHaveLength(6);
    expect(parsed.edges).toEqual(expect.arrayContaining([
      expect.objectContaining({ source: root.id, target: values.id, label: 'values' }),
      expect.objectContaining({ source: values.id, target: record.id, label: '[1]' }),
    ]));
    expect(parsed.stats).toEqual({ nodeCount: 7, edgeCount: 6, maxDepth: 2 });
  });

  it.each(['{}', '[]'])('renders empty %s as a single node without rows', (source) => {
    const parsed = graph(source);
    expect(parsed.nodes).toMatchObject([{ kind: source === '{}' ? 'object' : 'array', rows: [], childCount: 0 }]);
    expect(parsed.stats).toEqual({ nodeCount: 1, edgeCount: 0, maxDepth: 0 });
  });

  it.each([
    ['null', 'null', 'null'], ['false', 'boolean', 'false'], ['42', 'number', '42'],
    ['"hello"', 'string', '"hello"'],
  ])('renders the root primitive %s', (source, valueKind, valuePreview) => {
    expect(graph(source).nodes).toMatchObject([{
      id: 'node-root', kind: 'primitive', childCount: 0,
      rows: [{ jsonPath: '$', valueKind, valuePreview }],
    }]);
  });

  it('accepts shared YAML aliases at independent paths', () => {
    const parsed = graph('first: &item {name: Ada}\nsecond: *item');
    expect(parsed.nodes.map((node) => node.jsonPath)).toEqual(['$', '$.first', '$.second']);
    expect(parsed.nodes[1].id).not.toBe(parsed.nodes[2].id);
  });

  it('returns a diagnostic for a circular YAML alias', () => {
    expect(parseDataToGraph('root: &root\n  self: *root')).toMatchObject({
      ok: false, error: { message: expect.stringMatching(/circular/i) },
    });
  });

  it('returns size and depth diagnostics instead of constructing an oversized graph', () => {
    const wide = `[${'0,'.repeat(40_000)}0]`;
    const deep = `${'['.repeat(5_000)}0${']'.repeat(5_000)}`;
    expect(parseDataToGraph(wide)).toMatchObject({ ok: false, error: { message: expect.stringMatching(/large/i) } });
    expect(parseDataToGraph(deep)).toMatchObject({ ok: false, error: { message: expect.stringMatching(/deep/i) } });
  });
});

describe('layoutJsonGraph', () => {
  const fixture = '{"branch":{"nested":{"leaf":{}}},"sibling":{}}';

  it.each([['LR', 'x', 'width'], ['TB', 'y', 'height']] as const)(
    'lays out each %s rank beyond the preceding rank', (direction, axis, dimension) => {
      const { nodes, edges } = graph(fixture);
      const layout = layoutJsonGraph(nodes, edges, { direction, collapsedIds: new Set() });
      const positions = new Map(layout.nodes.map((node) => [node.id, node]));
      expect(layout.visibleNodeCount).toBe(nodes.length);
      expect(layout.edges).toEqual(edges);
      for (const edge of layout.edges) {
        const parent = positions.get(edge.source)!;
        const child = positions.get(edge.target)!;
        expect(child.position[axis]).toBeGreaterThan(parent.position[axis] + parent.data[dimension]);
      }
    },
  );

  it('sizes cards from row text, with a capped width and room for empty content', () => {
    const empty = graph('{}').nodes[0];
    const large = graph(JSON.stringify({ large: 'x'.repeat(200), small: 2 })).nodes[0];
    expect(computeNodeDimensions(empty)).toEqual({ width: 210, height: 58 });
    expect(computeNodeDimensions(large)).toEqual({ width: 340, height: 82 });
    expect(large).toMatchObject({ width: 340, height: 82 });
  });

  it('hides all reachable descendants, preserves siblings, and recomputes flags when expanded', () => {
    const { nodes, edges } = graph(fixture);
    const branch = nodes.find((node) => node.jsonPath === '$.branch')!;
    const nested = nodes.find((node) => node.jsonPath === '$.branch.nested')!;
    const options = {
      direction: 'LR' as const,
      collapsedIds: new Set([branch.id, nested.id]),
      matchedIds: new Set([branch.id, nested.id]),
      activeMatchId: branch.id,
    };
    const collapsed = layoutJsonGraph(nodes, edges, options);
    expect(collapsed.visibleNodeCount).toBe(3);
    expect(collapsed.nodes.map((node) => node.data.jsonPath)).toEqual(['$', '$.branch', '$.sibling']);
    expect(collapsed.edges.map((edge) => edge.label)).toEqual(['branch', 'sibling']);
    expect(collapsed.nodes[1].data).toMatchObject({
      isCollapsed: true, hiddenDescendantCount: 2, childCount: 1, isMatch: true, isActiveMatch: true,
    });
    expect(collapsed.nodes[2].data).toMatchObject({
      isCollapsed: false, hiddenDescendantCount: 0, isMatch: false, isActiveMatch: false,
    });

    const expanded = layoutJsonGraph(nodes, edges, { ...options, collapsedIds: new Set(), activeMatchId: nested.id });
    expect(expanded.visibleNodeCount).toBe(5);
    expect(expanded.edges).toEqual(edges);
    expect(expanded.nodes.find((node) => node.id === branch.id)?.data).toMatchObject({
      isCollapsed: false, hiddenDescendantCount: 0, isMatch: true, isActiveMatch: false,
    });
    expect(expanded.nodes.find((node) => node.id === nested.id)?.data.isActiveMatch).toBe(true);
    expect(branch).toMatchObject({ isCollapsed: false, isMatch: false });
  });
});

describe('searchJsonGraph', () => {
  const { nodes } = graph('{"Display Name":"Ada","team":{"owner":"Ada","site":"ROME"}}');
  const [root, team] = nodes;

  it('finds matching keys, previews, and paths regardless of case', () => {
    expect(searchJsonGraph(nodes, 'display name')).toEqual([root.id]);
    expect(searchJsonGraph(nodes, ' RoMe ')).toEqual([team.id]);
    expect(searchJsonGraph(nodes, '$.team.owner')).toEqual([team.id]);
    expect(searchJsonGraph(nodes, '$["display name"]')).toEqual([root.id]);
    expect(searchJsonGraph(nodes, 'ROOT')).toEqual([root.id]);
  });

  it('returns unique matches in input order and ignores blank queries', () => {
    expect(searchJsonGraph([team, root, team], 'ada')).toEqual([team.id, root.id]);
    expect(searchJsonGraph(nodes, ' \n ')).toEqual([]);
    expect(searchJsonGraph(nodes, 'unknown')).toEqual([]);
  });
});
