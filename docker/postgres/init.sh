#!/bin/sh
# Cria os papéis e bancos do StockPulse. Roda uma vez: na criação do volume local,
# na CI e no banco publicado (docs/publicacao.md). Usa as variáveis do psql (PGHOST...).
#   stockpulse_owner: dono do esquema (migrações e manutenção)
#   stockpulse_app:   usado pela API; sem DDL, permissões concedidas por migração
# Quem executa não precisa ser superusuário: basta CREATEROLE e CREATEDB, como no Neon.
set -eu

DATABASES="${DATABASES:-stockpulse stockpulse_test}"

psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER:-postgres}" --dbname postgres \
     -v owner_password="$OWNER_DB_PASSWORD" -v app_password="$APP_DB_PASSWORD" <<'SQL'
CREATE ROLE stockpulse_owner LOGIN PASSWORD :'owner_password';
CREATE ROLE stockpulse_app LOGIN PASSWORD :'app_password';
-- Sem isso, quem não é superusuário não cria um banco em nome do novo dono.
GRANT stockpulse_owner TO CURRENT_USER WITH SET TRUE, INHERIT TRUE;
SQL

for database in $DATABASES; do
  psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER:-postgres}" --dbname postgres \
       -c "CREATE DATABASE $database OWNER stockpulse_owner"
  psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER:-postgres}" --dbname "$database" <<SQL
REVOKE ALL ON DATABASE $database FROM PUBLIC;
GRANT CONNECT ON DATABASE $database TO stockpulse_app;
ALTER SCHEMA public OWNER TO stockpulse_owner;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO stockpulse_app;
SQL
done
