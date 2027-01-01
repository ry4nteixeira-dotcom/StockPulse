#!/bin/sh
# Cria os papéis e bancos do StockPulse. Roda uma vez, na criação do volume,
# e também na CI. Usa as variáveis padrão do psql (PGHOST, PGPASSWORD...).
#   stockpulse_owner: dono do esquema (migrações e manutenção)
#   stockpulse_app:   usado pela API; sem DDL, permissões concedidas por migração
set -eu

psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER:-postgres}" --dbname postgres \
     -v owner_password="$OWNER_DB_PASSWORD" -v app_password="$APP_DB_PASSWORD" <<'SQL'
CREATE ROLE stockpulse_owner LOGIN PASSWORD :'owner_password';
CREATE ROLE stockpulse_app LOGIN PASSWORD :'app_password';
CREATE DATABASE stockpulse OWNER stockpulse_owner;
CREATE DATABASE stockpulse_test OWNER stockpulse_owner;
SQL

for database in stockpulse stockpulse_test; do
  psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER:-postgres}" --dbname "$database" <<SQL
REVOKE ALL ON DATABASE $database FROM PUBLIC;
GRANT CONNECT ON DATABASE $database TO stockpulse_app;
ALTER SCHEMA public OWNER TO stockpulse_owner;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO stockpulse_app;
SQL
done
