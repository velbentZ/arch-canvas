import type { ArchCanvasDocument, FlowArchEdge, FlowArchNode } from './types';

export const DEFAULT_JSON_SAMPLE = JSON.stringify(
  {
    platform: 'ArchCanvas Cloud',
    version: '2.4.0',
    region: 'us-west-2',
    gateway: {
      host: 'api.archcanvas.dev',
      tls: '1.3',
      rateLimit: {
        requestsPerMinute: 1200,
        burst: 250,
      },
    },
    services: [
      {
        name: 'auth-service',
        replicas: 3,
        runtime: 'node-22',
        cache: { engine: 'redis', ttlSeconds: 900 },
      },
      {
        name: 'diagram-engine',
        replicas: 4,
        runtime: 'rust-1.84',
        features: ['dagre-layout', 'svg-export', 'mermaid-ast'],
      },
    ],
    storage: {
      primary: {
        engine: 'postgresql',
        version: '17',
        highAvailability: true,
      },
      events: {
        broker: 'kafka',
        partitions: 12,
      },
    },
  },
  null,
  2
);

export const DEFAULT_MERMAID_SAMPLE = `flowchart LR
    Client([Web / Mobile Client]) -->|HTTPS / JWT| GW[API Gateway]
    GW --> Auth[Auth Service]
    GW --> Diagram[Diagram Engine]
    GW --> AI[AI Assistant]
    Auth --> Redis[(Redis Cache)]
    Diagram --> PG[(PostgreSQL)]
    Diagram -->|Async Export| MQ{{Kafka Event Bus}}
    MQ --> Worker[Render Worker]
    AI -.->|OpenAI API| LLM([External LLM])`;

export const DEFAULT_FLOW_NODES: FlowArchNode[] = [
  {
    id: 'client-1',
    type: 'archNode',
    position: { x: 40, y: 170 },
    data: { label: 'Web Client', subtitle: 'React + Vite SPA', kind: 'client' },
  },
  {
    id: 'gw-1',
    type: 'archNode',
    position: { x: 300, y: 170 },
    data: { label: 'API Gateway', subtitle: 'TLS / Rate Limit', kind: 'gateway' },
  },
  {
    id: 'svc-auth',
    type: 'archNode',
    position: { x: 570, y: 50 },
    data: { label: 'Auth Service', subtitle: 'JWT / OAuth2', kind: 'service' },
  },
  {
    id: 'svc-core',
    type: 'archNode',
    position: { x: 570, y: 270 },
    data: { label: 'Diagram Service', subtitle: 'Graph & Export API', kind: 'service' },
  },
  {
    id: 'redis-1',
    type: 'archNode',
    position: { x: 850, y: 40 },
    data: { label: 'Redis Cluster', subtitle: 'Session & Cache', kind: 'redis' },
  },
  {
    id: 'db-1',
    type: 'archNode',
    position: { x: 850, y: 200 },
    data: { label: 'PostgreSQL', subtitle: 'Primary Store', kind: 'database' },
  },
  {
    id: 'mq-1',
    type: 'archNode',
    position: { x: 850, y: 350 },
    data: { label: 'Kafka Bus', subtitle: 'Async Events', kind: 'mq' },
  },
];

export const DEFAULT_FLOW_EDGES: FlowArchEdge[] = [
  { id: 'e-client-gw', source: 'client-1', target: 'gw-1', label: 'HTTPS', animated: true },
  { id: 'e-gw-auth', source: 'gw-1', target: 'svc-auth', label: 'Verify Token' },
  { id: 'e-gw-core', source: 'gw-1', target: 'svc-core', label: 'REST / WS' },
  { id: 'e-auth-redis', source: 'svc-auth', target: 'redis-1', label: 'Sessions' },
  { id: 'e-core-db', source: 'svc-core', target: 'db-1', label: 'SQL' },
  { id: 'e-core-mq', source: 'svc-core', target: 'mq-1', label: 'Publish', animated: true },
];

export function createDefaultDocument(): ArchCanvasDocument {
  return {
    version: 1,
    id: 'doc-default',
    name: 'Cloud Architecture Workbench',
    updatedAt: new Date().toISOString(),
    activeMode: 'json-crack',
    jsonCrack: {
      source: DEFAULT_JSON_SAMPLE,
      format: 'json',
      direction: 'LR',
    },
    mermaidStudio: {
      code: DEFAULT_MERMAID_SAMPLE,
      look: 'classic',
      templateId: 'microservices',
    },
    flowCanvas: {
      nodes: DEFAULT_FLOW_NODES.map((node) => ({
        ...node,
        position: { ...node.position },
        data: { ...node.data },
      })),
      edges: DEFAULT_FLOW_EDGES.map((edge) => ({ ...edge })),
      direction: 'LR',
    },
  };
}
