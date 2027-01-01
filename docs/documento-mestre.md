# StockPulse: planejamento do MVP

## Contexto

Pequenos negócios controlam estoque em planilhas e perdem rastreabilidade. O StockPulse centraliza esse controle e existe para **demonstrar competência Fullstack com Python em um portfólio**. Não é produto comercial nem ERP.

**Decisões de produto:** cadastro público de empresas; demo gravável com reset periódico; interface e README em pt-BR, com código, API e commits em inglês.

**Foco técnico:** movimentação correta sob concorrência, isolamento entre empresas provado por testes e auditoria gravada na mesma transação da operação.

---

## 1. Definição do MVP

Aplicação web em que uma empresa se cadastra, mantém seu catálogo, registra entradas, saídas e ajustes sem nunca ficar com saldo negativo, vê o que precisa repor e consegue responder "quem mudou isso, quando e por quê".

## 2. Funcionalidades e prioridades

| Módulo | P0: indispensável | P1: se houver tempo |
|---|---|---|
| Autenticação | Cadastro de empresa + admin, login, logout, troca da própria senha, limite de tentativas | Cloudflare Turnstile no cadastro; troca obrigatória da senha inicial |
| Usuários | Listar, criar, mudar papel, ativar/desativar; admin redefine senha de outro usuário | |
| Produtos | Criar, listar (busca, filtro, paginação), editar, desativar, reativar | |
| Categorias | Criar, renomear, listar; excluir só se não houver produtos | |
| Movimentações | Entrada, saída, ajuste por contagem, histórico | Chave de idempotência contra envio duplicado |
| Alertas | Selo visual e lista de reposição | |
| Auditoria | Registro automático e consulta com filtros (admin) | |
| Dashboard | Totais, estoque baixo, últimas movimentações, gráfico de entradas × saídas (30 dias) | Valor em estoque a preço de custo |
| Relatórios | Histórico e resumo por período/produto; estoque baixo | |
| Entrega | Docker Compose, CI, seed, README, deploy, reset da demo | Teste E2E com Playwright |

## 3. Fora do MVP (P2)

Compras, fornecedores, vendas, fiscal, IA, múltiplos depósitos, lotes e validade, código de barras, quantidades fracionadas, exportação CSV/PDF, notificações por e-mail, convites por e-mail, recuperação de senha por e-mail, 2FA, login social, tempo real, tema escuro, internacionalização, papéis customizáveis.

**Também ficam de fora, por decisão técnica:**
- **Redis, Celery e filas:** nada no MVP precisa deles.
- **JWT com refresh token:** sessão no banco é mais simples e permite revogação imediata.
- **Camada genérica de repositórios:** o SQLAlchemy já cumpre esse papel.
- **Row-Level Security:** boa defesa adicional, mas complica pool, testes e manutenção. Filtro por empresa, FKs compostas e testes de abuso bastam aqui. Fica registrado em ADR.

## 4. Requisitos funcionais

- **RF01** Cadastrar empresa com seu primeiro administrador.
- **RF02** Entrar, sair e trocar a própria senha.
- **RF03** Admin gerencia usuários da própria empresa.
- **RF04** Admin gerencia produtos e categorias.
- **RF05** Admin e operador registram entradas e saídas; só admin registra ajuste.
- **RF06** Consultar histórico com responsável, horário, justificativa e saldo antes/depois.
- **RF07** Identificar produtos abaixo do mínimo, com quantidade faltante.
- **RF08** Dashboard e relatórios calculados com dados reais do banco.
- **RF09** Filtrar relatórios por período e produto.
- **RF10** Admin consulta a auditoria da própria empresa.
- **RF11** Restaurar a empresa demo por comando agendado.

## 5. Requisitos não funcionais

- **Segurança:** autorização sempre no backend; nenhum segredo no repositório ou nos logs.
- **Consistência:** saldo, movimentação e auditoria são gravados juntos ou nenhum é gravado.
- **Desempenho:** toda listagem é paginada (máximo 100); sem consultas N+1.
- **Acessibilidade:** teclado, foco visível, contraste WCAG AA e estado nunca indicado só por cor.
- **Responsividade:** utilizável a partir de 360 px.
- **Horários:** armazenados em UTC; exibição e filtros por dia em `America/Sao_Paulo`.
- **Custo:** zero, dentro das cotas gratuitas.
- **Manutenção:** Ruff, mypy e TypeScript estrito sem erros na CI.

## 6. Regras de negócio

**Estoque**
1. Quantidades são inteiras. Entrada e saída exigem valor maior que zero.
2. Produto nasce com saldo 0. O estoque inicial é uma entrada, então todo saldo tem origem no histórico.
3. O saldo só muda por movimentação; o endpoint de edição não aceita esse campo.
4. Saída maior que o saldo retorna `409 insufficient_stock` e não grava nada.
5. No ajuste, o usuário informa a **quantidade contada** e o backend calcula a diferença. A requisição leva o saldo que estava na tela; se ele mudou, retorna `409 stock_changed`. Ajuste sem diferença é rejeitado.
6. Justificativa é obrigatória (3 a 300 caracteres).
7. Movimentações são imutáveis. Erros são corrigidos com nova movimentação.

**Produtos**
8. SKU é normalizado (sem espaços nas pontas, maiúsculas) e único por empresa, inclusive entre inativos.
9. Não há exclusão física. Só se desativa produto com saldo 0, para não esconder estoque.
10. Produto inativo não recebe movimentação e sai dos alertas, mas permanece no histórico.
11. Estoque baixo: produto ativo com `current_stock < min_stock`. Saldo 0 mostra "Esgotado".

**Usuários**
12. E-mail é único em todo o sistema; cada usuário pertence a uma empresa.
13. A empresa nunca fica sem administrador ativo, mesmo com requisições simultâneas.
14. Desativar usuário ou redefinir senha encerra suas sessões. Troca de papel vale na requisição seguinte.

**Permissões**

| Ação | Operador | Admin |
|---|:-:|:-:|
| Dashboard, produtos, alertas, relatórios | ✓ | ✓ |
| Entrada e saída | ✓ | ✓ |
| Ajuste de inventário | | ✓ |
| Criar/editar/desativar produtos e categorias | | ✓ |
| Usuários e auditoria | | ✓ |

## 7. Modelo de dados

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
```

| Tabela | Campos principais |
|---|---|
| `companies` | id, name, is_demo, created_at |
| `users` | id, company_id, name, email, password_hash, role (`admin`/`operator`), is_active |
| `sessions` | id, user_id, token_hash, created_at, last_seen_at, expires_at |
| `auth_throttle` | key_hash, window_start, attempts |
| `categories` | id, company_id, name |
| `products` | id, company_id, category_id?, sku, name, description, cost_price `NUMERIC(12,2)`, min_stock, current_stock, is_active, timestamps |
| `stock_movements` | id, company_id, product_id, user_id, type (`in`/`out`/`adjustment`), quantity_delta, stock_before, stock_after, reason, created_at |
| `audit_logs` | id, company_id, actor_user_id?, action, entity_type, entity_id, before/after `JSONB`, request_id, created_at |

IDs são UUID.

**Garantias no próprio banco**
- `UNIQUE (company_id, sku)`, `UNIQUE (company_id, lower(name))` em categorias e `UNIQUE (lower(email))`.
- `CHECK` para saldo, mínimo e custo ≥ 0, e para `stock_after = stock_before + quantity_delta`.
- **FKs compostas** com `company_id`: o banco recusa movimentação que aponte para produto de outra empresa.
- Índices para histórico (`company_id, created_at` e `company_id, product_id, created_at`) e auditoria.
- **Dois papéis no PostgreSQL:** `stockpulse_owner` (migrações e manutenção) e `stockpulse_app` (API). O segundo só tem `SELECT` e `INSERT` em `audit_logs` e `stock_movements`; o append-only vale mesmo se houver um bug na API.

`current_stock` é derivado do histórico, mas fica armazenado para leitura rápida e para servir de ponto de bloqueio. Um teste confirma que ele é sempre igual à soma das movimentações.

## 8. Arquitetura do backend

Monólito modular: FastAPI, Pydantic, **SQLAlchemy síncrono** com psycopg 3 e Alembic. Síncrono porque a carga não justifica async e as transações ficam mais fáceis de ler e testar.

- **Rota:** HTTP, schema, dependência de permissão.
- **Serviço:** regras e consultas; a empresa sempre vem da sessão, nunca da requisição.
- **Transação:** uma por operação, com commit em um único lugar antes da resposta.

**Movimentação:** abrir transação → `SELECT … FOR UPDATE` no produto filtrando por empresa → validar → atualizar saldo → inserir movimentação → inserir auditoria → commit. Duas saídas simultâneas do mesmo produto são serializadas; produtos diferentes não se bloqueiam.

**Erros:** formato único `{ "error": { "code", "message", "fields?", "request_id" } }`. Erro inesperado vira 500 genérico; o detalhe fica só no log.

**Dependências além da stack:** `argon2-cffi` (hash), `psycopg` (driver), `pydantic-settings` (configuração) e, em desenvolvimento, `uv`, `ruff`, `mypy`, `httpx`.

## 9. Arquitetura do frontend

React, TypeScript estrito, Vite, Tailwind e React Router, organizado por funcionalidade.

**Dependências além da stack:**
- **TanStack Query:** cache, carregamento, erro e invalidação após movimentação. Dispensa estado global; só a sessão usa contexto.
- **Recharts:** gráfico do dashboard.
- **openapi-typescript** (dev): gera os tipos a partir da API e evita divergência de contrato.

**Telas:** login, cadastro, dashboard, produtos, detalhe do produto com histórico, movimentações, reposição, relatórios, auditoria, usuários, minha conta. Categorias são geridas dentro de produtos.

### Direção visual: a ficha de estoque e o porta-paletes

A identidade vem do próprio assunto: a **ficha de estoque** em papel (data, entrada, saída, saldo) e as estruturas de armazém, com colunas azuis e longarinas laranja.

| Cor | Hex | Uso |
|---|---|---|
| Tinta | `#16213A` | Texto e navegação |
| Azul estrutura | `#1D4E9E` | Ações, links, foco |
| Laranja longarina | `#E4601B` | **Só** "precisa repor"; em texto, `#B5430F` |
| Vermelho | `#B3202A` | Esgotado e erros |
| Piso | `#EEF1F5` | Fundo da aplicação |
| Ficha | `#FFFFFF` | Superfície das tabelas |

- **Tipografia:** Archivo variável, hospedada no projeto. A largura condensada marca saldos e títulos, como em etiqueta de prateleira; a normal serve à leitura. Algarismos tabulares nas colunas numéricas.
- **Elemento marcante: a régua de saldo.** Escala horizontal com o nível atual e um traço fixo no mínimo. Aparece na lista, na reposição, no detalhe e na prévia da movimentação, sempre acompanhada do número.
- **Histórico como ficha:** entrada, saída e saldo em colunas separadas, alinhadas à direita. Lê-se a evolução do saldo de cima a baixo.
- **Indicadores** em frase e faixa única, não em grade de cards. Sem gradientes, sombras decorativas ou rótulos em caixa alta.
- **Movimento:** apenas resposta a ações. Ao confirmar, a régua vai do saldo antigo ao novo, em CSS e respeitando `prefers-reduced-motion`.
- **Estados:** todo fluxo tem carregamento, vazio, erro e sucesso, com texto que diz o que fazer.

```
Produto                    SKU        Saldo  Régua (| = mínimo)      
Parafuso sextavado M8      PAR-M8       240  ━━━━━━━|━━━━━━━━━       
Fita isolante 20 m         FIT-20         6  ━━─────|─────────  Repor 14
Luva nitrílica G           LUV-G          0  ───────|─────────  Esgotado

Ficha: Fita isolante 20 m
Data          Responsável   Justificativa        Entrada   Saída   Saldo
12/03 14:02   Ana           Compra semanal            30              36
13/03 09:15   Bruno         Pedido balcão                     30       6
```

No celular, cada linha vira um bloco com nome, saldo e régua; a ação de movimentar permanece visível.

**Sem Three.js, WebGL ou GSAP.** Cena 3D ou animação por rolagem não ajudam ninguém a controlar estoque, pesam no carregamento e são efeitos desnecessários para uma ferramenta de operação. O acabamento virá de tipografia, tabelas, régua e estados bem resolvidos.

## 10. Endpoints principais (`/api/v1`)

| Método e rota | Acesso |
|---|---|
| `POST /auth/register`, `POST /auth/login` | Público, com limite |
| `POST /auth/logout`, `GET /auth/me`, `POST /auth/change-password` | Autenticado |
| `GET/POST /users`, `PATCH /users/{id}`, `POST /users/{id}/reset-password` | Admin |
| `GET /categories` · `POST /categories`, `PATCH/DELETE /categories/{id}` | Autenticado · Admin |
| `GET /products`, `GET /products/{id}` | Autenticado |
| `POST /products`, `PATCH /products/{id}`, `POST /products/{id}/deactivate`, `/activate` | Admin |
| `GET /movements`, `POST /movements/in`, `POST /movements/out` | Autenticado |
| `POST /movements/adjustment` | Admin |
| `GET /dashboard` | Autenticado |
| `GET /reports/movement-summary`, `GET /reports/low-stock` | Autenticado |
| `GET /audit-logs` | Admin |
| `GET /health` | Público, sem dados internos |

O relatório de histórico usa `GET /movements` com filtros; a tela de reposição usa `/reports/low-stock`. Não há endpoints duplicados.

Códigos: `401` sem sessão, `403` sem permissão, `404` inexistente **ou de outra empresa**, `409` conflito de regra, `422` validação, `429` limite.

## 11. Autenticação, autorização e segurança

**Sessão opaca no banco**, não JWT:
- Token aleatório de 256 bits; o banco guarda apenas o SHA-256.
- Cookie `__Host-session` com `HttpOnly`, `Secure` e `SameSite=Lax`. Em desenvolvimento local (HTTP) o nome é `session`, sem `Secure`, porque o prefixo exige HTTPS; a configuração de produção recusa esse modo.
- Expira em 24 h de inatividade ou 7 dias no total. Logout apaga a sessão no servidor.
- Papel e situação do usuário são lidos do banco a cada requisição.

**Mesma origem em produção.** `workers.dev` e `onrender.com` são sites diferentes, e cookies entre eles seriam de terceiros, bloqueados por vários navegadores. Por isso um Cloudflare Worker serve o frontend e encaminha `/api/*` ao Render. Em desenvolvimento, o proxy do Vite faz o mesmo.

**Demais controles**
- **CSRF:** `SameSite=Lax` e validação de `Origin` em toda requisição que altera dados, inclusive login e cadastro.
- **CORS:** lista explícita por variável de ambiente, vazia em produção; nunca `*`.
- **Senhas:** Argon2id (19 MiB, 2 iterações, compatível com os 512 MB do Render), 12 a 128 caracteres. E-mail inexistente também passa por verificação fictícia, para não revelar contas pelo tempo de resposta.
- **Limite de tentativas:** contador no PostgreSQL por IP e por IP + e-mail, sem bloquear a conta globalmente, o que permitiria negar acesso a terceiros.
- **Acesso direto ao Render:** o Worker envia um segredo e o IP do cliente; em produção a API recusa chamadas sem o segredo, exceto `/health`.
- **Entrada:** schemas rejeitam campos desconhecidos, o que impede enviar `role` ou `company_id` indevidos. Consultas sempre parametrizadas.
- **Cabeçalhos:** CSP, `nosniff` e proteção contra iframe, definidos no arquivo `_headers` para o frontend e pela própria API para as respostas `/api/*`.

**Cadastro público: limites assumidos**
- Sem verificação de e-mail nem recuperação por e-mail; exigiriam serviço externo sem acrescentar muito ao portfólio. O admin redefine senhas da equipe, e um comando de manutenção cobre o próprio admin.
- O cadastro revela se um e-mail já existe (`409`). Sem envio de e-mail não há como evitar; o limite por IP reduz a enumeração, e o README documenta o fato.
- Limite por IP, teto diário de novas empresas e variável para desligar o cadastro.
- No ambiente publicado, empresas cadastradas são apagadas após 7 dias, com aviso na tela.

**Demo:** contas de admin e operador visíveis no login. Na empresa demo, a API bloqueia alterações de usuários e senhas. Quem quiser testar gestão de usuários cadastra uma empresa própria.

## 12. Auditoria

- Chamada explícita no serviço, na **mesma transação** da operação: se a auditoria falhar, a operação é desfeita.
- Ações: `company.registered`, `auth.login_succeeded`, `auth.login_failed`, `auth.logout`, `auth.password_changed`, `user.created`, `user.role_changed`, `user.deactivated`, `user.activated`, `user.password_reset`, `category.*`, `product.created`, `product.updated`, `product.deactivated`, `product.activated`, `stock.in`, `stock.out`, `stock.adjusted`.
- `before`/`after` usam **lista de campos permitidos** por entidade; campo novo não vaza por esquecimento.
- Login falho com e-mail desconhecido não tem empresa, então vai apenas para o log da aplicação, sem o e-mail.
- `request_id` é gerado no servidor e aparece na resposta, no log e na auditoria.
- Não há rota de edição ou exclusão, e o papel da API no banco não tem essa permissão. O reset da demo e a limpeza de 7 dias usam o papel de manutenção, fora da API. Essa exceção será documentada.

## 13. Estratégia de testes

Pytest contra **PostgreSQL real**; SQLite não reproduz bloqueios, papéis nem JSONB. A API de teste conecta como `stockpulse_app`.

| Área | Cenários decisivos |
|---|---|
| Autenticação | Cookie correto, sessão expirada ou revogada, usuário inativo, limite, `Origin` inválido |
| Permissões | Matriz parametrizada: cada rota × anônimo, operador, admin |
| Isolamento | Empresa A usando IDs da B em leitura, edição, movimentação, filtro e categoria; `company_id` injetado no corpo |
| Estoque | Saída acima do saldo, ajuste com saldo desatualizado, produto inativo, saldo = soma do histórico |
| Concorrência | Duas saídas de 7 com saldo 10: uma vence, a outra recebe 409, saldo 3; dois admins se rebaixando ao mesmo tempo |
| Auditoria | Conteúdo, ausência de segredos, reversão conjunta, `UPDATE`/`DELETE` recusados pelo banco |
| Falha em transação | Erro forçado após atualizar o saldo, ao inserir a movimentação e ao inserir a auditoria: nada fica gravado nos três casos |
| CRUD | Criar, listar com busca e paginação, editar, desativar e reativar produtos; categorias e usuários |
| Demo e manutenção | Bloqueio de alteração de contas demo; reset restaura os dados iniciais; limpeza apaga só empresas vencidas e nunca a demo |
| Validação | SKU duplicado, campos extras, limites, virada de dia nos filtros |

Um teste também falha se uma rota nova não estiver na matriz de permissões. No frontend, Vitest apenas para lógica própria, como cálculo do saldo previsto e tratamento de erros da API.

## 14. Estrutura de pastas

```
stockpulse/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── core/        # config, database, security, errors, logging, middleware
│   │   ├── modules/     # auth, users, catalog, inventory, audit, reports
│   │   │   └── <módulo>/ # router, schemas, models, service
│   │   └── cli/         # seed_demo, reset_demo, purge_expired, reset_password
│   ├── migrations/
│   ├── tests/           # por módulo + security/ + concurrency/
│   ├── Dockerfile
│   └── pyproject.toml
├── frontend/
│   ├── src/
│   │   ├── app/         # rotas, providers, layout
│   │   ├── features/    # páginas, componentes, hooks e API por domínio
│   │   ├── components/  # componentes compartilhados
│   │   └── lib/         # cliente HTTP, formatação, tipos gerados
│   └── worker/          # proxy /api e cabeçalhos
├── docker/postgres/     # criação dos papéis e bancos
├── docs/                # este documento, arquitetura, banco, ADRs, screenshots
├── .github/workflows/   # ci, deploy, demo-maintenance
├── docker-compose.yml
├── .env.example
└── README.md
```

Dashboard e relatórios ficam no módulo `reports`, pois só fazem leitura.

## 15. Plano de implementação

Cada fase termina com testes passando, fluxo verificado no navegador quando houver tela, documentação atualizada e registro das decisões tomadas.

| Fase | Entrega | Evidência |
|---|---|---|
| **0. Fundação** | Estrutura, Compose, configuração, erros, `request_id`, papéis do banco, CI | `docker compose up` sobe tudo; health e lint verdes |
| **1. Autenticação e auditoria base** | Cadastro, login, logout, sessão, CSRF, limite, serviço de auditoria; telas e layout autenticado | Testes de sessão e abuso; fluxo no navegador |
| **2. Usuários e RBAC** | Gestão de usuários, minha conta, matriz de permissões, isolamento | Testes de permissões, isolamento e último admin |
| **3. Catálogo** | Categorias e produtos, com telas | CRUD, SKU, isolamento e auditoria |
| **4. Movimentações** | Entrada, saída, ajuste, histórico, painel lateral | Testes de concorrência e reversão |
| **5. Leitura** | Alertas, dashboard, relatórios, tela de auditoria | Números conferidos com dados conhecidos |
| **6. Acabamento** | Seed, reset, limpeza, responsividade, acessibilidade, revisão de segurança | Percurso completo como admin e operador |
| **7. Publicação** | README, diagramas, ADRs, screenshots, deploy | Roteiro de verificação na URL pública |

Um P1 só entra entre as fases 6 e 7. Atingidos os critérios da seção 16, o escopo é congelado: só correções.

**Infraestrutura gratuita**

| Serviço | Limite relevante | Tratamento |
|---|---|---|
| Render | Dorme após 15 min e leva cerca de 1 min para voltar; 750 h/mês; sem pre-deploy no plano gratuito | Tela "iniciando o servidor"; migrações pelo GitHub Actions |
| Neon | 1 GB por projeto, 100 CU-h/mês, suspende após 5 min | Seed pequeno, `pool_pre_ping`, health sem consultar o banco |
| Cloudflare Workers | 100 mil requisições/dia; arquivos estáticos não contam | O Worker executa apenas em `/api/*`, com cabeçalhos dos estáticos por arquivo `_headers` |

Fontes: [Render Free](https://render.com/docs/free), [Render Deploys](https://docs.render.com/deploys), [Neon Plans](https://neon.com/docs/introduction/plans.md), [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations), [Workers Limits](https://developers.cloudflare.com/workers/platform/limits). Os valores serão reconferidos na fase 7.

## 16. Critérios de aceitação

1. Um clone limpo sobe com os comandos do README, sem passos ocultos.
2. Todos os itens P0 funcionam de ponta a ponta, sem dados simulados no frontend.
3. Testes, lint e checagem de tipos passam localmente e na CI.
4. Os testes de concorrência passam 20 vezes seguidas.
5. Toda rota privada está coberta pela matriz de permissões e, quando recebe ID, pelo teste de isolamento.
6. Toda operação da seção 12 gera auditoria sem dados sensíveis, e o banco recusa alterá-la.
7. Nenhum segredo no histórico do Git, verificado por varredura.
8. Telas principais utilizáveis em 360 px e 1440 px, e por teclado.
9. Demo publicada com reset funcionando.
10. README com problema, funcionalidades, tecnologias, arquitetura, diagrama do banco, execução local, variáveis de ambiente, testes, decisões, screenshots, link e acesso da demo e resumo em inglês.
11. API documentada pelo OpenAPI gerado pelo FastAPI, com descrição, permissões e erros de cada rota, acessível em `/api/docs`.

## Riscos técnicos

| Risco | Tratamento |
|---|---|
| Saldo divergente sob concorrência | Bloqueio de linha, `CHECK` no banco e testes com threads reais |
| Esquecer o filtro de empresa em uma consulta | Empresa obrigatória na assinatura dos serviços, FKs compostas, testes por rota |
| Abuso do cadastro público ou da demo | Limites, teto diário, chave de desligamento, reset diário, limpeza em 7 dias |
| Recrutador encontra o servidor dormindo | Mensagem clara na tela e aviso no README; screenshots como alternativa |
| Agendamento do GitHub desativado após 60 dias sem atividade no repositório | Execução manual disponível e item no checklist de manutenção |
| Migração quebrar a API publicada | Migração antes do deploy, compatível com a versão anterior, testada na CI em banco vazio |
| Escopo crescer | P1 só após a fase 6; P2 não entra; escopo congelado na conclusão |
| Decisões técnicas difíceis de reconstituir depois | ADRs curtos a cada fase |

## Verificação final

1. `docker compose up`, aplicar migrações e seed.
2. Executar `pytest`, `ruff`, `mypy`, `tsc --noEmit`, `vitest` e o build.
3. No navegador: cadastrar empresa → criar operador → criar produto → entrada → saída → tentar saída acima do saldo → ajuste → conferir alerta, dashboard, relatório e auditoria.
4. Como operador, chamar diretamente uma rota de admin e confirmar `403`.
5. Com a sessão da empresa A, usar um ID da empresa B e confirmar `404`.
