# StockPulse

Gestão de estoque para pequenos negócios. Projeto de portfólio com FastAPI,
PostgreSQL e React.

![CI](https://github.com/ry4nteixeira-dotcom/StockPulse/actions/workflows/ci.yml/badge.svg)

**Demonstração:** <https://stockpulse.ry4nteixeira.workers.dev>

Entre com uma das contas mostradas na tela de login. A API está num plano gratuito e
dorme quando fica sem uso, então o primeiro acesso pode levar cerca de um minuto. O
roteiro de publicação está em [docs/publicacao.md](docs/publicacao.md).

*English summary at the [end of this page](#english-summary).*

## O problema

Pequenos negócios controlam estoque em planilhas e perdem o rastro: o saldo não bate e
ninguém sabe quem mudou o quê. Aqui todo saldo tem origem numa movimentação com
responsável e justificativa, e toda alteração fica na auditoria.

![Painel com a prateleira de itens a repor, gráfico de entradas e saídas e últimas movimentações](docs/screenshots/painel.webp)

| Ficha de estoque | Movimentação com prévia do saldo |
|---|---|
| ![Ficha de estoque de um produto](docs/screenshots/ficha.webp) | ![Painel lateral registrando uma saída](docs/screenshots/movimentacao.webp) |
| **Produtos** | **Auditoria** |
| ![Lista de produtos com a régua de saldo](docs/screenshots/produtos.webp) | ![Registro de auditoria com filtros](docs/screenshots/auditoria.webp) |

<details>
<summary>Login e celular</summary>

![Login com as contas de demonstração](docs/screenshots/login.webp)

<img src="docs/screenshots/celular.webp" alt="Painel em um celular" width="300">

</details>

## O que faz

- Cada empresa se cadastra e só enxerga os próprios dados.
- Administradores gerenciam a equipe; operadores consultam e registram entradas e saídas.
- Quem recebe uma senha criada por outra pessoa precisa trocá-la no primeiro acesso.
- Verificação anti-robô opcional no cadastro (Cloudflare Turnstile).
- Produtos com SKU único por empresa, categorias, busca, filtros e aviso de reposição.
- Entrada, saída e ajuste por contagem, sem saldo negativo, com ficha de estoque.
- Reenviar a mesma movimentação (clique repetido, rede instável) não a registra de novo.
- Auditoria gravada na mesma transação de cada alteração, com tela de consulta.
- Painel com itens a repor, valor em estoque a preço de custo e entradas e saídas dos
  últimos 30 dias; relatórios por período e produto.

## Como é feito

React, TypeScript, Vite e Tailwind; Python, FastAPI, SQLAlchemy 2 e Alembic; PostgreSQL;
Docker Compose e GitHub Actions. Diagramas, modelo do banco e decisões em
[docs/arquitetura.md](docs/arquitetura.md).

## Decisões que os testes verificam

| Decisão | Como é provada |
|---|---|
| Duas saídas simultâneas não gastam o mesmo saldo | `tests/inventory/test_concurrency.py` |
| O mesmo envio repetido vale uma vez | `tests/inventory/test_idempotency.py` |
| Falha no meio da operação não grava nada | `tests/inventory/test_movements.py` |
| Uma empresa não alcança dados de outra | `tests/security/test_isolation.py` |
| Toda rota tem regra de acesso declarada | `tests/security/test_permissions.py` |
| A API não consegue reescrever auditoria nem histórico | papel do banco sem `UPDATE` e `DELETE` |

Os caminhos são relativos a `backend/`.

## Executar com Docker

```bash
cp .env.example .env
docker compose up --build
```

| O quê | Endereço |
|---|---|
| Aplicação | http://localhost:5173 |
| Documentação da API | http://localhost:8000/api/docs |

Ao subir, o Compose cria uma empresa de demonstração; a tela de login traz os
botões para entrar nela como administrador ou operador.

O script que cria os papéis do banco só roda quando o volume é criado. Para
recomeçar do zero (apaga os dados locais): `docker compose down -v`.

## Variáveis de ambiente

| Variável | Usada por | Descrição |
|---|---|---|
| `POSTGRES_PASSWORD` | banco local | Senha do superusuário |
| `OWNER_DB_PASSWORD` | banco e migrações | Senha de `stockpulse_owner` |
| `APP_DB_PASSWORD` | banco e API | Senha de `stockpulse_app` |
| `DATABASE_URL` | API | Conexão com o papel `stockpulse_app` |
| `MIGRATION_DATABASE_URL` | Alembic | Conexão com o papel `stockpulse_owner` |
| `ENVIRONMENT` | API | `development`, `test` ou `production` (padrão) |
| `TRUSTED_ORIGINS` | API | Lista JSON de origens do frontend aceitas em escritas; obrigatória em produção |
| `REGISTRATION_ENABLED` | API | Liga ou desliga o cadastro público (padrão `true`) |
| `MAX_COMPANIES_PER_DAY` | API | Teto diário de novas empresas (padrão 20) |
| `WRITES_PER_MINUTE` | API | Escritas por usuário a cada minuto (padrão 60) |
| `DEMO_ENABLED` | API | Mostra as contas de demonstração no login (padrão `false`) |
| `RETENTION_DAYS` | API | Prazo avisado às empresas de teste; vazio não avisa |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | API | Ligam o Cloudflare Turnstile no cadastro; as duas ou nenhuma |
| `PROXY_SECRET` | API e proxy | Segredo do proxy do frontend; obrigatório em produção |
| `ALLOWED_ORIGINS` | API | Lista JSON de origens CORS; vazia por padrão, `*` é recusado |
| `API_PROXY_TARGET` | Vite | Endereço da API para o proxy de `/api` |

## Manutenção

Rodam fora da API, com o papel dono do banco:

```bash
docker compose run --rm migrate python -m app.cli reset-demo
docker compose run --rm migrate python -m app.cli purge-expired --days 7
docker compose run --rm migrate python -m app.cli reset-password pessoa@empresa.com
```

`purge-expired` apaga de vez as empresas de teste mais antigas que o prazo.

## Testes e qualidade

Requer [uv](https://docs.astral.sh/uv/), Node 22.22 ou superior e o banco no ar
(`docker compose up -d db`).

```bash
cd backend
uv sync
uv run pytest
uv run ruff check . && uv run ruff format --check . && uv run mypy app tests

cd ../frontend
npm ci
npm test
npm run build
```

O teste de ponta a ponta roda no navegador, contra a aplicação no ar
(`docker compose up`):

```bash
cd frontend
npx playwright install chromium   # só na primeira vez
npm run e2e
```

Depois de mudar rotas ou schemas, regenere os tipos do frontend com
`npm run gen:api`.

## Limites conhecidos

- Não há verificação de e-mail nem recuperação de senha por e-mail.
- O cadastro revela se um e-mail já existe; o limite por IP reduz a enumeração.
- Não há teto de itens por empresa: o volume é contido pelo limite de escritas por
  minuto e pela limpeza periódica.

## English summary

StockPulse is a multi-tenant inventory app built as a full-stack portfolio project:
FastAPI, PostgreSQL and React with TypeScript. Companies register themselves; admins
manage products and users, operators record stock in and out.

Points worth a look:

- **Concurrency:** movements lock the product row, so two requests cannot spend the same
  stock. A test runs them in parallel.
- **Tenant isolation:** the company comes from the session, composite foreign keys back
  it up, and every route with an ID is tested against another company's data.
- **Audit trail:** written in the same transaction as the change; the API's database role
  cannot update or delete it.
- **Security:** opaque server-side sessions, Argon2id, origin checks, rate limits, body
  size limit and a strict Content Security Policy.

Run it with `cp .env.example .env && docker compose up --build`, open
http://localhost:5173 and use one of the demo buttons. The interface is in Brazilian
Portuguese; code and commits are in English.
