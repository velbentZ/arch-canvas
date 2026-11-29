/**
 * Pure engineering template library for Mermaid Studio.
 *
 * No React, no rendering side effects: every entry is a plain data record whose
 * `code` is syntactically valid Mermaid v11. The C4 context template is drawn as
 * a `flowchart` with trust-boundary subgraphs (instead of the experimental C4
 * plugin) so it renders cleanly in both the `classic` and `handDrawn` looks.
 */

export type MermaidDiagramCategory =
  | 'architecture'
  | 'sequence'
  | 'er'
  | 'state'
  | 'c4';

export interface MermaidTemplate {
  id: string;
  name: string;
  category: MermaidDiagramCategory;
  description: string;
  code: string;
}

export const MERMAID_TEMPLATES: readonly MermaidTemplate[] = [
  {
    id: 'microservices',
    name: 'Microservices Architecture',
    category: 'architecture',
    description:
      'Event-driven microservices topology with a gateway, cache, datastore, and async render workers.',
    // Mirrors DEFAULT_MERMAID_SAMPLE in src/core/defaults.ts.
    code: `flowchart LR
    Client([Web / Mobile Client]) -->|HTTPS / JWT| GW[API Gateway]
    GW --> Auth[Auth Service]
    GW --> Diagram[Diagram Engine]
    GW --> AI[AI Assistant]
    Auth --> Redis[(Redis Cache)]
    Diagram --> PG[(PostgreSQL)]
    Diagram -->|Async Export| MQ{{Kafka Event Bus}}
    MQ --> Worker[Render Worker]
    AI -.->|OpenAI API| LLM([External LLM])`,
  },
  {
    id: 'auth-sequence',
    name: 'OAuth2 & JWT Auth Sequence',
    category: 'sequence',
    description:
      'OAuth2 login and JWT issuance with a Redis token-cache hit versus a refresh fallback.',
    code: `sequenceDiagram
    autonumber
    actor User as End User
    participant Client as Web Client
    participant GW as API Gateway
    participant Auth as Auth Service
    participant Redis as Redis Cache
    participant IdP as Identity Provider

    User->>Client: Sign in
    Client->>GW: POST /login (credentials)
    GW->>Auth: Validate credentials
    Auth->>Redis: Lookup session token
    alt Token cache hit
        Redis-->>Auth: Cached JWT (valid)
        Auth-->>GW: 200 OK + JWT
    else Cache miss / expired
        Auth->>IdP: OAuth2 token request
        IdP-->>Auth: Access + refresh token
        Auth->>Redis: Store JWT (TTL 900s)
        Auth-->>GW: 200 OK + new JWT
    end
    GW-->>Client: Set-Cookie / Bearer token
    Client-->>User: Signed-in session`,
  },
  {
    id: 'ecommerce-er',
    name: 'E-Commerce Domain ER',
    category: 'er',
    description:
      'Core commerce domain: users, orders, line items, products, and payments with typed keys.',
    code: `erDiagram
    USER ||--o{ ORDER : places
    ORDER ||--|{ ORDER_ITEM : contains
    PRODUCT ||--o{ ORDER_ITEM : "listed in"
    ORDER ||--o| PAYMENT : "paid by"

    USER {
        uuid id PK
        string email UK
        string display_name
        timestamp created_at
    }
    ORDER {
        uuid id PK
        uuid user_id FK
        string status
        decimal total_amount
        timestamp created_at
    }
    ORDER_ITEM {
        uuid id PK
        uuid order_id FK
        uuid product_id FK
        int quantity
        decimal unit_price
    }
    PRODUCT {
        uuid id PK
        string sku UK
        string name
        decimal price
        int stock
    }
    PAYMENT {
        uuid id PK
        uuid order_id FK
        string provider
        string status
        decimal amount
    }`,
  },
  {
    id: 'order-state',
    name: 'Order Lifecycle State Machine',
    category: 'state',
    description:
      'Order lifecycle from pending payment through fulfillment, delivery, cancellation, and refund.',
    code: `stateDiagram-v2
    [*] --> Pending
    Pending --> Authorized : payment authorized
    Pending --> Cancelled : cancel / timeout
    Authorized --> Fulfilling : start fulfillment
    Authorized --> Cancelled : auth voided
    Fulfilling --> Shipped : carrier pickup
    Fulfilling --> Cancelled : out of stock
    Shipped --> Delivered : proof of delivery
    Delivered --> Refunded : return approved
    Cancelled --> [*]
    Delivered --> [*]
    Refunded --> [*]

    state Fulfilling {
        [*] --> Picking
        Picking --> Packing
        Packing --> Handoff
        Handoff --> [*]
    }

    note right of Authorized
        Funds are captured but not settled
        until fulfillment completes.
    end note`,
  },
  {
    id: 'c4-context',
    name: 'C4 System Context',
    category: 'c4',
    description:
      'C4 system context drawn as trust-boundary subgraphs so it renders in every Mermaid look.',
    code: `flowchart TB
    subgraph Actors["Actors / Users"]
        Customer([Customer])
        Admin([Platform Admin])
    end

    subgraph Platform["Core Platform Boundary"]
        WebApp[Web Application]
        ApiCore[Diagram API]
        Engine[Rendering Engine]
        Store[(Project Store)]
    end

    subgraph External["External Systems"]
        LLM([External LLM Provider])
        Email([Email Service])
        IdP([Identity Provider])
    end

    Customer -->|Browse and edit| WebApp
    Admin -->|Manage projects| WebApp
    WebApp -->|REST / WebSocket| ApiCore
    ApiCore --> Engine
    ApiCore --> Store
    Engine -.->|Generate via API| LLM
    ApiCore -.->|Send notifications| Email
    ApiCore -.->|Verify identity| IdP`,
  },
];

export function getMermaidTemplateById(id: string): MermaidTemplate | undefined {
  return MERMAID_TEMPLATES.find((template) => template.id === id);
}
