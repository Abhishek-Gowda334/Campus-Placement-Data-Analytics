from contextlib import contextmanager
from typing import Generator, Tuple
import mysql.connector
from mysql.connector import Error as MySQLError
from config.settings import Config


def get_db_connection(use_database: bool = True):
    """Create and return a MySQL database connection."""
    conn_kwargs = {
        "host": Config.MYSQL_HOST,
        "port": Config.MYSQL_PORT,
        "user": Config.MYSQL_USER,
        "password": Config.MYSQL_PASSWORD,
        "connection_timeout": 3,
    }
    if use_database:
        conn_kwargs["database"] = Config.MYSQL_DATABASE
    return mysql.connector.connect(**conn_kwargs)


@contextmanager
def db_cursor(dictionary: bool = True) -> Generator:
    """Context manager yielding a MySQL cursor and ensuring clean closing."""
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=dictionary)
    try:
        yield cursor
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()


def check_db_connection() -> Tuple[bool, str]:
    """Check whether the configured MySQL database is reachable."""
    try:
        conn = get_db_connection(use_database=True)
        if conn.is_connected():
            server_info = conn.get_server_info()
            conn.close()
            return True, f"Connected to MySQL {server_info} ({Config.MYSQL_DATABASE})"
        return False, "MySQL connection returned inactive state"
    except MySQLError as exc:
        return False, f"MySQL unavailable: {exc.msg}"
    except Exception as exc:
        return False, f"MySQL check error: {str(exc)}"

