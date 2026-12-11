"""Initialize the MySQL database and tables from schema.sql."""

from pathlib import Path
import sys
import mysql.connector

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from config.settings import Config  # noqa: E402


def init_database() -> None:
    schema_path = Path(__file__).resolve().parent / "schema.sql"
    sql_script = schema_path.read_text(encoding="utf-8")

    conn = mysql.connector.connect(
        host=Config.MYSQL_HOST,
        port=Config.MYSQL_PORT,
        user=Config.MYSQL_USER,
        password=Config.MYSQL_PASSWORD,
    )
    cursor = conn.cursor()
    try:
        for statement in sql_script.split(";"):
            stmt = statement.strip()
            if stmt:
                cursor.execute(stmt)
        conn.commit()
        print(f"Successfully initialized database '{Config.MYSQL_DATABASE}'.")
    finally:
        cursor.close()
        conn.close()


if __name__ == "__main__":
    init_database()
