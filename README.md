# StockPulse

Gestão de estoque para pequenos negócios. Projeto de portfólio com FastAPI,
PostgreSQL e React.

> **Situação:** em construção. Concluídas as fases 0 a 5. Faltam dados de
> demonstração, limpeza automática e publicação. O plano está em
> [docs/documento-mestre.md](docs/documento-mestre.md).

## O que já funciona

- Cada empresa se cadastra e só enxerga os próprios dados.
- Administradores gerenciam a equipe; operadores consultam e registram entradas e saídas.
- Produtos com SKU único por empresa, categorias, busca, filtros e aviso de reposição.
- Entrada, saída e ajuste por contagem, sem saldo negativo, com ficha de estoque.
- Auditoria gravada na mesma transação de cada alteração, com tela de consulta.
- Painel com itens a repor e entradas e saídas dos últimos 30 dias; relatórios por
  período e produto.

## Decisões que os testes verificam

| Decisão | Como é provada |
|---|---|
| Duas saídas simultâneas não gastam o mesmo saldo | `tests/inventory/test_concurrency.py` |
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
| `ALLOWED_ORIGINS` | API | Lista JSON de origens CORS; vazia por padrão, `*` é recusado |
| `API_PROXY_TARGET` | Vite | Endereço da API para o proxy de `/api` |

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

Depois de mudar rotas ou schemas, regenere os tipos do frontend com
`npm run gen:api`.

## Limites conhecidos

- Não há verificação de e-mail nem recuperação de senha por e-mail.
- O cadastro revela se um e-mail já existe; o limite por IP reduz a enumeração.
- Atrás de um proxy, o limite por IP ainda enxerga o endereço do proxy. Isso será
  tratado na publicação.
- Não há limite de requisições nas escritas autenticadas nem de itens por empresa.
