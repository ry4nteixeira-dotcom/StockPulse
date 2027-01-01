# Arquitetura

## Visão geral

```mermaid
flowchart LR
  B[Navegador] -->|HTTPS, cookie de sessão| W[Cloudflare Worker]
  W -->|arquivos| S[Build do React]
  W -->|/api, segredo e IP do cliente| A[FastAPI no Render]
  A -->|stockpulse_app| D[(PostgreSQL no Neon)]
  G[GitHub Actions] -->|stockpulse_owner: migrações e manutenção| D
  A -.->|cadastro, se configurado| T[Cloudflare Turnstile]
```

No ambiente local, o proxy do Vite ocupa o lugar do Worker.

A API é um monólito modular. Cada módulo em `backend/app/modules/` separa rota (HTTP e
permissão), schema (validação) e serviço (regra e consulta). Cada requisição usa uma
transação, confirmada antes da resposta.

## Uma saída de estoque

```mermaid
sequenceDiagram
  participant N as Navegador
  participant A as API
  participant D as PostgreSQL
  N->>A: POST /api/v1/movements/out
  A->>A: sessão, origem, limite e validação
  A->>D: SELECT produto FOR UPDATE (da empresa da sessão)
  alt saldo suficiente
    A->>D: atualiza saldo, insere movimentação e auditoria
    A->>D: COMMIT
    A-->>N: 201
  else saldo insuficiente
    A->>D: ROLLBACK
    A-->>N: 409 insufficient_stock
  end
```

## Banco de dados

```mermaid
erDiagram
  companies ||--o{ users : possui
  companies ||--o{ categories : possui
  companies ||--o{ products : possui
  companies ||--o{ audit_logs : registra
  users ||--o{ sessions : abre
  categories |o--o{ products : classifica
  products ||--o{ stock_movements : movimenta
  users ||--o{ stock_movements : executa
  users |o--o{ audit_logs : causa

  companies { uuid id PK
    text name
    bool is_demo }
  users { uuid id PK
    uuid company_id FK
    text email UK
    text role
    bool is_active
    bool must_change_password }
  sessions { uuid id PK
    uuid user_id FK
    text token_hash UK
    timestamptz expires_at }
  categories { uuid id PK
    uuid company_id FK
    text name }
  products { uuid id PK
    uuid company_id FK
    uuid category_id FK
    text sku
    numeric cost_price
    int min_stock
    int current_stock }
  stock_movements { uuid id PK
    uuid company_id FK
    uuid product_id FK
    uuid user_id FK
    text type
    int quantity_delta
    int stock_before
    int stock_after
    text reason
    uuid idempotency_key }
  audit_logs { uuid id PK
    uuid company_id FK
    uuid actor_user_id FK
    text action
    jsonb before
    jsonb after }
```

Há ainda `auth_throttle`, os contadores dos limites de tentativas e de escrita.

O banco garante sozinho:

- SKU único por empresa; e-mail único no sistema.
- Saldo, mínimo e custo nunca negativos; `stock_after = stock_before + quantity_delta`.
- Movimentação, produto, categoria e autor sempre da mesma empresa (chaves compostas).
- Uma chave de idempotência registra no máximo uma movimentação por empresa.
- `stockpulse_app` não altera nem apaga auditoria e movimentações.

## Decisões

1. [Sessão opaca no banco](adr/0001-sessoes-no-banco.md)
2. [Frontend e API na mesma origem](adr/0002-mesma-origem.md)
3. [Isolamento entre empresas](adr/0003-isolamento-entre-empresas.md)
4. [Histórico somente com inserção](adr/0004-historico-somente-insercao.md)
5. [Bloqueio na movimentação](adr/0005-bloqueio-na-movimentacao.md)
6. [Gráfico sem biblioteca](adr/0006-grafico-sem-biblioteca.md)
