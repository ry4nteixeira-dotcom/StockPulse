# Publicação

Neon (banco), Render (API) e Cloudflare Workers (frontend), nos planos gratuitos. Confira
os limites de cada um no dia: eles mudam.

Nada é publicado por `push`. Quem publica é o workflow **Publicar**, acionado à mão.

Antes de começar: ative a verificação em duas etapas no GitHub e nos três provedores.
Nenhum dos valores abaixo vai para o repositório.

## 1. Banco (Neon)

1. Crie um projeto com PostgreSQL 17, na região **AWS US West (Oregon)**, a mesma da API.
2. Anote o host da conexão **direta** (sem `-pooler`), o usuário e a senha.
3. Crie duas senhas, uma para cada papel: **32 caracteres ou mais, só letras e números**,
   diferentes entre si. O gerador do seu gerenciador de senhas serve. Símbolos quebrariam o
   endereço de conexão.
4. Crie os papéis e o banco (uma única vez), pelo navegador **ou** com Docker.

### Pelo editor SQL do Neon

No painel, abra **SQL Editor**. Rode um bloco de cada vez, no banco indicado. O editor
guarda um histórico do que foi executado, inclusive as senhas do primeiro bloco: não
compartilhe o acesso a esse projeto.

**Bloco 1**, no banco `neondb` (o que vem selecionado). Troque `SENHA_DO_OWNER` e
`SENHA_DO_APP` pelas suas, mantendo as aspas:

```sql
DO $$
DECLARE
  owner_password text := 'SENHA_DO_OWNER';
  app_password text := 'SENHA_DO_APP';
BEGIN
  IF owner_password !~ '^[A-Za-z0-9]{32,}$' OR app_password !~ '^[A-Za-z0-9]{32,}$'
     OR owner_password = app_password THEN
    RAISE EXCEPTION 'Troque as duas senhas: 32 ou mais letras e números, diferentes entre si';
  END IF;
  EXECUTE format('CREATE ROLE stockpulse_owner LOGIN PASSWORD %L', owner_password);
  EXECUTE format('CREATE ROLE stockpulse_app LOGIN PASSWORD %L', app_password);
  EXECUTE 'GRANT stockpulse_owner TO CURRENT_USER WITH SET TRUE, INHERIT TRUE';
END $$;
```

**Bloco 2**, ainda no `neondb`, sozinho:

```sql
CREATE DATABASE stockpulse OWNER stockpulse_owner;
```

**Bloco 3**: troque o banco selecionado no editor para **`stockpulse`** e rode:

```sql
REVOKE ALL ON DATABASE stockpulse FROM PUBLIC;
GRANT CONNECT ON DATABASE stockpulse TO stockpulse_app;
ALTER SCHEMA public OWNER TO stockpulse_owner;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO stockpulse_app;
```

**Conferência**, no mesmo banco:

```sql
SELECT
  current_database() = 'stockpulse' AS banco_certo,
  has_database_privilege('stockpulse_app', current_database(), 'CONNECT') AS api_conecta,
  has_schema_privilege('stockpulse_app', 'public', 'USAGE') AS api_usa_o_esquema,
  NOT has_schema_privilege('stockpulse_app', 'public', 'CREATE') AS api_nao_cria_tabelas,
  (SELECT pg_get_userbyid(nspowner) = 'stockpulse_owner'
     FROM pg_namespace WHERE nspname = 'public') AS dono_certo,
  NOT EXISTS (SELECT 1 FROM pg_auth_members
     WHERE member = 'stockpulse_app'::regrole) AS api_sem_papeis_extras;
```

As seis colunas precisam mostrar `true`. As tabelas são criadas depois, pelo workflow
**Publicar**.

### Com Docker

Na raiz do repositório:

```bash
read -rsp "Senha do usuário do Neon: " PGPASSWORD; echo
read -rsp "Senha para stockpulse_owner: " OWNER_DB_PASSWORD; echo
read -rsp "Senha para stockpulse_app: " APP_DB_PASSWORD; echo
export PGPASSWORD OWNER_DB_PASSWORD APP_DB_PASSWORD

docker run --rm -v "$PWD/docker/postgres:/scripts:ro" \
  -e PGPASSWORD -e OWNER_DB_PASSWORD -e APP_DB_PASSWORD \
  -e PGHOST=SEU-HOST.neon.tech -e PGSSLMODE=require \
  -e POSTGRES_USER=SEU-USUARIO -e DATABASES=stockpulse \
  postgres:17-alpine sh /scripts/init.sh
```

As duas conexões que você vai usar:

```text
postgresql+psycopg://stockpulse_owner:SENHA@SEU-HOST.neon.tech/stockpulse?sslmode=require
postgresql+psycopg://stockpulse_app:SENHA@SEU-HOST.neon.tech/stockpulse?sslmode=require
```

## 2. Endereços e segredo do proxy

- O endereço do site é `https://stockpulse.SEU-SUBDOMINIO.workers.dev`. O subdomínio
  aparece no painel da Cloudflare, em *Workers & Pages*.
- Gere o `PROXY_SECRET` do mesmo jeito que as senhas do item 1.3. Ele vai no Render **e** no
  GitHub.

## 3. API (Render)

1. *New → Blueprint* e escolha este repositório. O arquivo `render.yaml` já descreve o serviço.
2. Preencha o que ele pedir:

   | Variável | Valor |
   |---|---|
   | `DATABASE_URL` | a conexão do `stockpulse_app` |
   | `TRUSTED_ORIGINS` | `["https://stockpulse.SEU-SUBDOMINIO.workers.dev"]` |
   | `PROXY_SECRET` | o segredo do item 2 |

3. Em *Settings*, copie o **Deploy Hook**. Anote também o endereço `https://….onrender.com`.

### Verificação anti-robô no cadastro (opcional)

No painel da Cloudflare, em *Turnstile*, crie um widget com o endereço do site
(`stockpulse.SEU-SUBDOMINIO.workers.dev`, sem `https://`). No Render, em *Environment*,
adicione `TURNSTILE_SITE_KEY` e `TURNSTILE_SECRET_KEY` com os dois valores. Sem eles o
cadastro funciona sem a verificação; as chaves de teste da Cloudflare são recusadas em
produção.

## 4. Token da Cloudflare

*My Profile → API Tokens → Create Token*, com o modelo **Edit Cloudflare Workers**,
restrito à sua conta. Anote também o *Account ID*.

## 5. GitHub

Em *Settings → Environments*, crie `production` e limite-o ao branch `main`.

| Tipo | Nome | Valor |
|---|---|---|
| Secret do ambiente | `MIGRATION_DATABASE_URL` | a conexão do `stockpulse_owner` |
| Secret do ambiente | `RENDER_DEPLOY_HOOK` | item 3.3 |
| Secret do ambiente | `CLOUDFLARE_API_TOKEN` | item 4 |
| Secret do ambiente | `CLOUDFLARE_ACCOUNT_ID` | item 4 |
| Secret do ambiente | `PROXY_SECRET` | item 2 |
| Variable do ambiente | `API_ORIGIN` | endereço `onrender.com`, sem barra no final |
| Variable do ambiente | `SITE_URL` | endereço `workers.dev`, sem barra no final |

## 6. Publicar

*Actions → Publicar → Run workflow*, no branch `main`. Ele roda toda a CI, aplica as
migrações, recria a demonstração, pede o deploy ao Render, publica o Worker e confere o
endereço público.

Depois que der certo, crie a variável **de repositório** `PUBLISHED` com o valor `true`.
Ela liga a manutenção diária, que restaura a demonstração e apaga empresas de teste com
mais de 7 dias. Ela roda o código do último commit publicado, mesmo que o `main` já esteja
adiante. Rode-a uma vez à mão para conferir. Não exija aprovação manual no ambiente
`production`, ou a rotina ficará esperando por você.

O GitHub desativa agendamentos de repositórios sem atividade por 60 dias; se acontecer,
reative em *Actions*.

## 7. Conferir o site

- [ ] Entrar na demonstração como administrador e como operador.
- [ ] Recarregar a página de um produto não dá erro.
- [ ] Cadastrar uma empresa, criar um produto, dar entrada e saída.
- [ ] Uma saída maior que o saldo é recusada.
- [ ] Nas ferramentas do navegador, o cookie é `__Host-session`, `Secure` e `HttpOnly`, e o
      console não mostra erros de *Content Security Policy*.
- [ ] `https://….onrender.com/api/v1/public-config` responde `403` (só o proxy entra).

## Se algo der errado

| Sintoma | Causa provável |
|---|---|
| "A publicação ainda não foi configurada" | `API_ORIGIN` ou `PROXY_SECRET` vazios no GitHub |
| Toda chamada responde `403` "Acesso não permitido" | `PROXY_SECRET` diferente entre Render e GitHub |
| Só gravar falha, com `403` | `TRUSTED_ORIGINS` não é exatamente o endereço do site |
| Cadastro responde "Não foi possível confirmar agora" | A API não alcançou o Turnstile; a chave secreta pode ser tirada enquanto isso |
| Primeiro acesso demora | O plano gratuito do Render suspende o serviço ocioso |
| API não inicia | Veja o log: produção exige senhas próprias, origens e segredo |

Para fechar o cadastro público, defina `REGISTRATION_ENABLED=false` no Render. Para voltar
uma versão, use *Rollback* no Render e na Cloudflare; migrações precisam continuar
compatíveis com a versão anterior.
