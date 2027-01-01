"""Linha de comando de manutenção.

MIGRATION_DATABASE_URL=... python -m app.cli reset-demo
MIGRATION_DATABASE_URL=... python -m app.cli purge-expired --days 7
MIGRATION_DATABASE_URL=... python -m app.cli reset-password pessoa@empresa.com
"""

import argparse
import getpass
import os
import sys

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app import maintenance, models  # noqa: F401 - registra todos os modelos


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="app.cli", description="Manutenção do StockPulse")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("reset-demo", help="recria a empresa de demonstração")
    purge = commands.add_parser("purge-expired", help="apaga empresas de teste antigas")
    # Sem valor padrão: apagar dados exige dizer o prazo.
    purge.add_argument("--days", type=int, required=True)
    password = commands.add_parser("reset-password", help="define uma nova senha")
    password.add_argument("email")
    args = parser.parse_args(argv)

    url = os.environ.get("MIGRATION_DATABASE_URL")
    if not url:
        sys.exit("Defina MIGRATION_DATABASE_URL (papel dono do banco).")
    # O log da publicação é público: erros não mostram os valores das consultas.
    engine = create_engine(url, hide_parameters=True)
    try:
        with Session(engine) as db:
            if args.command == "reset-demo":
                maintenance.reset_demo(db)
                message = "Empresa de demonstração recriada."
            elif args.command == "purge-expired":
                removed = maintenance.purge_expired(db, days=args.days)
                message = f"Empresas removidas: {removed}."
            else:
                # Pela entrada padrão, para a senha não ficar no histórico do terminal.
                maintenance.reset_password(db, args.email, getpass.getpass("Nova senha: "))
                message = "Senha redefinida e sessões encerradas."
            db.commit()
    except ValueError as error:
        sys.exit(str(error))
    finally:
        engine.dispose()
    print(message)


if __name__ == "__main__":
    main()
