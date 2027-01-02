# StockPulse

Gestão de estoque multiempresa. Projeto de portfólio Fullstack (FastAPI, PostgreSQL,
React). **Não é produto comercial nem ERP.** Plano completo:
[docs/documento-mestre.md](docs/documento-mestre.md). Em caso de dúvida, ele manda.

## Regras de trabalho

- Trabalhar por fases pequenas. Não avançar com teste, lint ou tipo falhando.
- TDD: escrever o teste, vê-lo falhar, implementar o mínimo.
- Não declarar algo pronto sem ter executado a verificação.
- Nada de dados simulados no lugar de funcionalidade: a tela usa a API real.
- Commit, push e deploy só com autorização explícita.
- Não adicionar funcionalidade fora do escopo. Dependência nova precisa de justificativa.
- Ao final de cada fase, informar: implementado, arquivos, decisões, testes, problemas, pendências.

## Idioma

- Interface, README e documentação: português do Brasil.
- Código, nomes, rotas e commits: inglês.

## Escopo

**Dentro (P0):** cadastro de empresa e login; usuários (admin e operador); produtos e
categorias; entrada, saída e ajuste; alertas de estoque baixo; auditoria; dashboard;
relatórios por período e produto; Docker, CI, seed, demo com reset, deploy.

**P1 (aprovados, feitos):** troca obrigatória de senha, chave de idempotência, valor em
estoque, teste E2E e Turnstile no cadastro (opcional, desligado sem as chaves). Com os
critérios atendidos, o escopo está congelado: só correções.

**Fora:** compras, fornecedores, vendas, fiscal, IA, múltiplos depósitos, lotes, código
de barras, quantidades fracionadas, exportação, e-mail, 2FA, login social, tempo real,
alternância de tema, i18n, papéis customizáveis, Redis, filas, microsserviços, JWT, RLS,
repositórios genéricos.

## Fases

0. Fundação (concluída)
1. Autenticação e auditoria base (concluída)
2. Usuários e RBAC (concluída)
3. Catálogo (concluída)
4. Movimentações (concluída)
5. Alertas, dashboard, relatórios, tela de auditoria (concluída)
6. Acabamento: seed, reset, acessibilidade, revisão de segurança (concluída)
7. Publicação (concluída): <https://stockpulse.ry4nteixeira.workers.dev>. Nova versão só
   pelo workflow **Publicar**; guia em [docs/publicacao.md](docs/publicacao.md)

## Comandos

```bash
cp .env.example .env && docker compose up --build   # tudo
docker compose up -d db                             # só o banco, para testar

cd backend
uv run pytest
uv run ruff check . && uv run ruff format --check . && uv run mypy app tests

cd frontend
npm test && npm run build
npm run e2e                                         # com a aplicação no ar
```

Aplicação em `:5173`, documentação da API em `:8000/api/docs`.

## Arquitetura

Monólito modular.

```
backend/app/core/        config, banco, segurança, erros, middleware
backend/app/modules/<m>/ router.py, schemas.py, models.py, service.py
backend/migrations/      Alembic
frontend/src/app/        rotas, providers, layout
frontend/src/features/   uma pasta por domínio
frontend/src/components/ compartilhados
frontend/src/lib/        cliente HTTP, formatação, tipos gerados
```

- SQLAlchemy 2 **síncrono** com psycopg 3.
- Rota cuida de HTTP; serviço cuida de regra e consulta.
- Uma transação por operação, confirmada antes da resposta.
- Frontend: TypeScript estrito, TanStack Query para dados do servidor, contexto só para sessão.
- Tipos da API gerados com `openapi-typescript` (TypeScript 5.9; não subir para 7).

## Segurança (obrigatória)

- Autorização sempre no backend. Esconder botão não é segurança.
- A empresa vem **da sessão**, nunca da requisição. Toda consulta filtra por `company_id`.
- Recurso de outra empresa responde `404`.
- Sessão opaca no banco (token de 256 bits, guardado como SHA-256), cookie HttpOnly,
  `SameSite=Lax`, e `__Host-` com `Secure` fora do desenvolvimento.
- Sessão expira em 24 h de inatividade ou 7 dias no total.
- Validar `Origin` em toda requisição que altera dados.
- Senhas com Argon2id (19 MiB, 2 iterações), 12 a 128 caracteres.
- Limite de tentativas por IP e por IP + e-mail, sem bloquear a conta inteira.
- Schemas rejeitam campos desconhecidos.
- Nunca registrar senha, token, segredo ou query string em log ou auditoria.
- Papel `stockpulse_app` sem DDL; cada migração concede as permissões que a API usa.

## Regras de negócio

- Quantidades inteiras; entrada e saída maiores que zero.
- Produto nasce com saldo 0; saldo só muda por movimentação.
- Saída maior que o saldo: `409 insufficient_stock`, nada é gravado.
- Ajuste informa a quantidade contada e o saldo esperado; se mudou, `409 stock_changed`.
- Justificativa obrigatória (3 a 300 caracteres). Movimentação é imutável.
- Movimentação bloqueia o produto com `SELECT … FOR UPDATE`.
- SKU normalizado (maiúsculas) e único por empresa. Sem exclusão física de produto.
- Só desativa produto com saldo 0. Inativo não movimenta.
- Estoque baixo: ativo com `current_stock < min_stock`.
- E-mail único no sistema. A empresa nunca fica sem admin ativo.
- Senha criada ou redefinida por outra pessoa: até trocar, só `me`, sair e trocar a senha
  (`403 password_change_required`).
- Movimentação com o mesmo `Idempotency-Key` devolve a primeira; conteúdo diferente, `409`.
- Operador: consulta, entrada e saída. Admin: tudo, incluindo ajuste, cadastros,
  usuários e auditoria.

## Auditoria

- Gravada na **mesma transação** da operação; se falhar, a operação é desfeita.
- `before`/`after` com lista de campos permitidos por entidade.
- `audit_logs` e `stock_movements`: a API só tem `SELECT` e `INSERT`.

## Erros

`{ "error": { "code", "message", "fields?", "request_id" } }`, mensagem em português.
`401` sem sessão, `403` sem permissão, `409` conflito de regra, `422` validação, `429` limite.

## Testes

PostgreSQL real, API conectada como `stockpulse_app`. Toda rota privada entra na matriz
de permissões; toda rota com ID entra no teste de isolamento. Cobrir concorrência,
falha no meio da transação e abuso, não só o caminho feliz.

## Interface

Visual "Doca": escuro azul-marinho, com profundidade por volume (decisão em [docs/adr](docs/adr)).

- Cores (tokens em `frontend/src/styles.css`): fundo `#0A1122`, superfície `#121C33`, texto
  `#EEF3FF`, ação `#2F66D8`, links `#97B8FF`, laranja `#FF8440` (**só** repor), vermelho
  `#FF8A91` (esgotado e erro).
- Fumaça atrás de toda a página (`src/three/smoke.ts`): simulação de fluido em WebGL 2, mexida
  pelo ponteiro, pela rolagem e pelos objetos (`src/lib/air.ts`). Na landing é contínua e tem
  pausa; no sistema assenta quando ninguém mexe. Sem WebGL 2 ou sem placa de vídeo (`src/lib/graphics.ts`), névoa parada em CSS.
- Superfícies de vidro: `.panel`, `.glass` (barras) e `.sheet` (diálogos); campos em `.well`. Só
  barras e diálogos desfocam o fundo: refazer o desfoque sobre a fumaça a cada quadro trava a página. A
  tinta escura (`--tint`) garante 4,5:1 no texto: medir ao mudá-la. Respeitar
  `prefers-reduced-transparency` e `prefers-reduced-motion`.
- Cantos em duas medidas: `rounded-control` (8 px, tudo que se clica ou preenche) e
  `rounded-surface` (14 px, painéis e barras). Sem botão em cápsula (`rounded-full`).
- Objetos 3D com luz de estúdio e relevo calculado na placa de vídeo (`src/three/studio.ts`), sem
  baixar textura.
- Fluidez antes de nitidez: a fumaça roda a 30 quadros por segundo e, se os quadros atrasam,
  `src/lib/pace.ts` reduz a resolução do 3D. Visitante vê a landing sem esperar a API
  (`src/app/entry.ts`), e as telas da barra buscam os dados antes do clique (`src/app/prefetch.ts`).
- Saldo e fluxo são caixas em 3D (`src/three/crates.ts`): a face da frente é a medida exata; só a
  profundidade se move. Sem WebGL, sem placa de vídeo ou com movimento reduzido, as mesmas caixas em CSS (`.crate`).
- Movimento: Three.js (objetos), cannon-es (física) e GSAP (rolagem e texto), sempre carregando o
  3D sob demanda e parando quando nada se move ou está fora da tela. Interface em CSS, curta e só
  `transform`, `opacity` e `clip-path`. Rolagem nunca é travada; movimento contínuo tem pausa.
- Nada de motor em WASM: a política de conteúdo (CSP) fica sem `wasm-unsafe-eval`.
- Archivo variável; condensada em títulos e saldos; algarismos tabulares em colunas.
- Elementos marcantes: prateleira no painel, régua de saldo × mínimo, ficha de estoque e, na
  landing, os produtos que voam para a prateleira, a pilha de reposição e o monte de produtos do fim.
- O painel abre pelo que precisa de reposição; o esgotado conta dentro desse número, nunca ao lado.
- Peças únicas: `Segmented` (escolha entre poucas opções), `Stepper` (quantidade), `Filters` (no
  celular recolhe e mostra quantos estão em uso), `MoveButton` e `ProductLink`. Link de texto com
  `.hit` tem 44 px de toque.
- No celular, a prateleira é uma fileira que corre de lado, dos mais críticos aos menos.
- Auditoria por dia; só acessos repetidos em sequência se juntam, sempre com todos os horários.
- No celular, barra inferior com 5 itens; Usuários e Auditoria ficam em Conta.
- Sem rótulos em caixa alta ou animação decorativa.
- Landing em `/` para quem não entrou; exemplos dela são identificados como ilustração.
- Todo fluxo tem carregamento, vazio, erro e sucesso.
- Utilizável em 360 px e por teclado; estado nunca indicado só por cor.
