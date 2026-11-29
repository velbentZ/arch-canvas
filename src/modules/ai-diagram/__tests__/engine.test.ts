import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  detectHeuristicInputKind, generateHeuristicDiagram, inferArchNodeKind,
  parseArchitectureFlow, parseDirectoryTree, parseTypeScriptDefinitions,
} from '../heuristics';
import { AI_SAMPLE_PRESETS, buildDiagramSystemPrompt, parseAiCompletionResponse } from '../prompt';
import {
  AI_CONFIG_STORAGE_KEY, DEFAULT_AI_CONFIG, clearAiApiKey, generateDiagramWithOpenAi,
  isLocalEndpoint, loadAiConfig, normalizeChatCompletionsUrl, saveAiConfig, validateAiConfig,
} from '../client';

async function checkMermaid(code: string, diagramType = 'flowchart-v2') {
  const { default: mermaid } = await import('mermaid');
  await expect(mermaid.parse(code)).resolves.toMatchObject({ diagramType });
}

describe('offline engine', () => {
  it.each([
    ['MobileApp', 'client'], ['API Gateway', 'gateway'], ['Auth Service', 'service'],
    ['S3 bucket', 'database'], ['Valkey', 'redis'], ['RabbitMQ', 'mq'], ['Stripe API', 'external'],
    ['Redis Session Storage', 'redis'], ['EventBus', 'mq'], ['Browser', 'client'], ['PostgreSQL', 'database'],
  ])('classifies %s as %s', (label, kind) => {
    expect(inferArchNodeKind(label)).toBe(kind);
  });

  it.each([
    ['root\n└── file.txt', 'directory-tree'], ['root\n|-- file.txt', 'directory-tree'],
    ['root/\n  src/\n    app.ts', 'directory-tree'], ['interface User { id: string }', 'typescript-types'],
    ['export type X = string | number;', 'typescript-types'], ['class X {}', 'typescript-types'],
    ['enum X { A }', 'typescript-types'], ['Web -> API', 'architecture-flow'],
    ['Gateway (TLS) -> API\n  API (gRPC) -> DB', 'architecture-flow'],
  ])('detects the input kind of %j', (input, kind) => {
    expect(detectHeuristicInputKind(input)).toBe(kind);
  });

  it('keeps tree ancestry and duplicate filenames distinct across branches', async () => {
    const result = parseDirectoryTree('root/\n|-- app/\n|   `-- index.tsx\n`-- data/\n    |-- index.tsx\n    `-- settings.yaml');
    const [root, app, first, data, second, settings] = result.nodes;
    expect(first.id).not.toBe(second.id);
    expect(first.data).toEqual({ label: 'index.tsx', kind: 'client', subtitle: '.tsx' });
    expect(settings.data.kind).toBe('database');
    expect(result.edges.map(e => [e.source, e.target])).toEqual([
      [root.id, app.id], [app.id, first.id], [root.id, data.id], [data.id, second.id], [data.id, settings.id],
    ]);
    expect(root.position.y).toBeLessThan(first.position.y);
    await checkMermaid(result.mermaidCode);
  });

  it('caps huge trees and keeps every edge attached', () => {
    const result = parseDirectoryTree('root/\n' + Array.from({ length: 65 }, (_, i) => '  file' + i + '.ts').join('\n'));
    expect(result.nodes).toHaveLength(60);
    expect(result.edges).toHaveLength(59);
    expect(result.warnings.join(' ')).toMatch(/truncat/i);
  });

  it('handles TypeScript declarations, nested references, methods, aliases, and comments', async () => {
    const result = parseTypeScriptDefinitions([
      'type Key = string; interface Base { id: Key }',
      'interface Item extends Base { owner?: User | null; nested: { order: Order }; }',
      'interface User { orders: Order[] }',
      'type Order = Record<string, Item> & { key: Key };',
      'export class Client extends Base implements User, Item {',
      '  // ghost: Fake',
      '  async get(id: Key): Promise<User> { return this.user; }',
      '  public orders: Order[] = [];',
      '}',
      'enum Status { New, Closed = "closed" }',
      'type Details = {',
      '  user: User',
      '  order: Order',
      '};',
    ].join('\n'));
    expect(result.nodes.map(n => n.data.label)).toEqual(['Key', 'Base', 'Item', 'User', 'Order', 'Client', 'Status', 'Details']);
    expect(result.mermaidCode).toContain('Base <|-- Item');
    expect(result.mermaidCode).toContain('Client ..|> User');
    expect(result.mermaidCode).toContain('Order --> Item');
    expect(result.mermaidCode).toContain('Item --> Order');
    expect(result.mermaidCode).toContain('get(');
    expect(result.nodes.at(-1)?.data.subtitle).toBe('2 members');
    expect(result.mermaidCode).not.toContain('ghost');
    await checkMermaid(result.mermaidCode, 'classDiagram');
  });

  it('keeps chained edge labels, subtitles, animation and normalized node identities', async () => {
    const input = [
      'API Gateway (Kong / TLS) -[gRPC]-> Auth Service -->|async event| Kafka',
      'api   gateway -- "REST" --> Web Client → Stripe API: GraphQL',
      'Kafka -.-> Worker ..> Redis ==> DB => Object Storage',
    ].join('\n');
    const result = parseArchitectureFlow(input);
    expect(result.nodes.filter(n => n.data.kind === 'gateway')).toHaveLength(1);
    expect(result.nodes[0].data.subtitle).toBe('Kong / TLS');
    expect(result.edges.map(e => [e.label, e.animated])).toEqual([
      ['gRPC', false], ['async event', true], ['REST', false], ['GraphQL', false],
      [undefined, true], [undefined, true], [undefined, false], [undefined, false],
    ]);
    await checkMermaid(result.mermaidCode);
  });

  it('chains bullet lists and honors explicit input hints', () => {
    const result = generateHeuristicDiagram('- Client\n- Gateway\n- DB', 'architecture-flow');
    expect(result.nodes.map(n => n.data.label)).toEqual(['Client', 'Gateway', 'DB']);
    expect(result.edges).toHaveLength(2);
    expect(result.warnings.join(' ')).toMatch(/chain/i);
    expect(() => generateHeuristicDiagram('   ')).toThrow('Please enter architecture notes, TypeScript types, or a directory tree.');
  });

  it('generates valid Mermaid for each of the three sample presets', async () => {
    expect(AI_SAMPLE_PRESETS).toHaveLength(3);
    for (const sample of AI_SAMPLE_PRESETS) {
      const result = generateHeuristicDiagram(sample.input);
      expect(result.detectedKind).toBe(sample.kind);
      expect(result.nodes.length).toBeGreaterThan(4);
      await checkMermaid(result.mermaidCode, sample.kind === 'typescript-types' ? 'classDiagram' : 'flowchart-v2');
    }
  });
});

const graph = {
  title: 'Example', summary: 'One connection',
  nodes: [{ id: 'a', label: 'Redis', kind: 'unknown' }, { id: 'b', label: 'Worker', kind: 'service' }],
  edges: [{ source: 'a', target: 'b' }, { source: 'a', target: 'missing' }],
};
const wrap = (language: string, content: string) => '\x60\x60\x60' + language + '\n' + content + '\n\x60\x60\x60';
const flow = 'flowchart LR\nA["Web Client"] -->|REST| B["API Gateway"]\nB -.-> C';

describe('AI completion parsing', () => {
  it('requests Mermaid v11 and a structured graph', () => {
    expect(buildDiagramSystemPrompt()).toMatch(/Mermaid v11/);
    expect(buildDiagramSystemPrompt()).toContain('redis');
  });

  it('keeps supplied Mermaid and validates structured graph nodes and references', async () => {
    const result = parseAiCompletionResponse(wrap('mermaid', flow) + '\n' + wrap('json', JSON.stringify(graph)));
    expect(result).toMatchObject({ source: 'openai', detectedKind: 'ai-generated', title: graph.title, mermaidCode: flow });
    expect(result.nodes[0].data.kind).toBe('redis');
    expect(result.edges).toHaveLength(1);
    await checkMermaid(result.mermaidCode);
  });

  it.each([flow, wrap('mermaid', flow)])('recovers the graph from Mermaid %j', (input) => {
    const result = parseAiCompletionResponse(input);
    expect(result.nodes.map(n => n.data.label)).toEqual(['Web Client', 'API Gateway', 'C']);
    expect(result.edges[0].label).toBe('REST');
    expect(result.edges[1].animated).toBe(true);
    expect(result.warnings).toHaveLength(1);
  });

  it('exports JSON-only graphs and synthesizes a graph for non-flowchart diagrams', async () => {
    const jsonResult = parseAiCompletionResponse(wrap('json', JSON.stringify(graph)));
    await checkMermaid(jsonResult.mermaidCode);
    const result = parseAiCompletionResponse(wrap('mermaid', 'classDiagram\nclass User'), 'Web -> API');
    expect(result.nodes).toHaveLength(2);
    expect(result.warnings).toHaveLength(1);
  });

  it('recovers compact chains with consecutive dotted links', () => {
    const result = parseAiCompletionResponse('graph TD; A-.->B-.->C; C-->D');
    expect(result.edges.map(edge => [edge.source, edge.target, edge.animated]))
      .toEqual([['A', 'B', true], ['B', 'C', true], ['C', 'D', false]]);
  });

  it('rejects prose and invalid fenced JSON', () => {
    expect(() => parseAiCompletionResponse('Nothing usable here.\n' + wrap('json', '{}'))).toThrow(/Mermaid.*graph/i);
  });
});

describe('OpenAI-compatible client', () => {
  const local = { ...DEFAULT_AI_CONFIG, baseUrl: 'http://localhost:11434/v1', model: 'local-model' };
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('normalizes endpoints and distinguishes loopback hosts from cloud URLs', () => {
    expect(normalizeChatCompletionsUrl(' https://example.test/v1/// ')).toBe('https://example.test/v1/chat/completions');
    expect(normalizeChatCompletionsUrl('http://localhost:11434/v1/chat/completions/')).toBe('http://localhost:11434/v1/chat/completions');
    expect(() => normalizeChatCompletionsUrl('file:///test')).toThrow(/http/i);
    for (const host of ['localhost', '127.0.0.1', '[::1]', '0.0.0.0']) {
      expect(isLocalEndpoint('http://' + host + ':1234')).toBe(true);
    }
    expect(isLocalEndpoint('https://localhost.example.test')).toBe(false);
    expect(validateAiConfig(DEFAULT_AI_CONFIG).errors.apiKey).toBeDefined();
    expect(validateAiConfig({ ...local, baseUrl: 'broken', model: ' ' }).errors).toMatchObject({
      baseUrl: expect.any(String), model: expect.any(String),
    });
    expect(validateAiConfig(local).valid).toBe(true);
  });

  it('persists and clears credentials and tolerates corrupt or unavailable storage', () => {
    const apiKey = crypto.randomUUID();
    expect(loadAiConfig()).toEqual(DEFAULT_AI_CONFIG);
    expect(saveAiConfig({ ...local, apiKey })).toBe(true);
    expect(loadAiConfig()).toEqual({ ...local, apiKey });
    expect(clearAiApiKey()).toEqual(local);
    expect(loadAiConfig()).toEqual(local);
    localStorage.setItem(AI_CONFIG_STORAGE_KEY, '{');
    expect(loadAiConfig()).toEqual(DEFAULT_AI_CONFIG);
    vi.stubGlobal('localStorage', undefined);
    expect(saveAiConfig(local)).toBe(false);
    expect(loadAiConfig()).toEqual(DEFAULT_AI_CONFIG);
  });

  it('sends the diagram prompt with credentials to a cloud endpoint', async () => {
    const apiKey = crypto.randomUUID();
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      choices: [{ message: { content: wrap('mermaid', flow) } }],
    }));
    const signal = new AbortController().signal;
    await expect(generateDiagramWithOpenAi(' Web -> API ', { ...DEFAULT_AI_CONFIG, apiKey }, { signal, fetchImpl }))
      .resolves.toMatchObject({ source: 'openai', mermaidCode: flow });
    const [url, request] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.openai.com/v1/chat/completions');
    expect(request).toMatchObject({ method: 'POST', signal });
    expect(new Headers(request?.headers).get('Authorization')).toBe('Bearer ' + apiKey);
    expect(JSON.parse(String(request?.body))).toMatchObject({
      model: DEFAULT_AI_CONFIG.model, temperature: 0.2,
      messages: [{ role: 'system', content: buildDiagramSystemPrompt() }, { role: 'user', content: 'Web -> API' }],
    });
  });

  it('rejects invalid Mermaid and rebuilds from valid JSON when available', async () => {
    const invalid = wrap('mermaid', 'flowchart LR\nA ---> [');
    const completion = (content: string) => Response.json({ choices: [{ message: { content } }] });
    const fetchImpl = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(completion(invalid))
      .mockResolvedValueOnce(completion(invalid + '\n' + wrap('json', JSON.stringify(graph))));
    await expect(generateDiagramWithOpenAi('Web -> API', local, { fetchImpl })).rejects.toThrow(/invalid Mermaid/i);
    const fallback = await generateDiagramWithOpenAi('Web -> API', local, { fetchImpl });
    expect(fallback.warnings.join(' ')).toMatch(/rebuilt/i);
    await checkMermaid(fallback.mermaidCode);
  });

  it('omits credentials for local endpoints and handles API errors and malformed responses', async () => {
    const fetchImpl = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: flow } }] }))
      .mockResolvedValueOnce(Response.json({ error: { message: 'Rejected' } }, { status: 401 }))
      .mockResolvedValueOnce(Response.json({ choices: [] }))
      .mockResolvedValueOnce(new Response('not JSON'))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockRejectedValueOnce(new DOMException('Aborted', 'AbortError'));
    const generate = () => generateDiagramWithOpenAi('Web -> API', local, { fetchImpl });
    await expect(generate()).resolves.toMatchObject({ source: 'openai' });
    expect(new Headers(fetchImpl.mock.calls[0][1]?.headers).has('Authorization')).toBe(false);
    await expect(generate()).rejects.toThrow(/401.*Rejected/);
    await expect(generate()).rejects.toThrow(/empty|no diagram/i);
    await expect(generate()).rejects.toThrow(/JSON/i);
    await expect(generate()).rejects.toThrow(/Failed to fetch/);
    await expect(generate()).rejects.toMatchObject({ name: 'AbortError' });
  });
});
