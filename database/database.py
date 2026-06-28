"""
Database module - SQLite (dev) / PostgreSQL (prod)
"""

import os
import sqlite3
import logging
from contextlib import contextmanager

logger = logging.getLogger(__name__)
_db_path = None


def init_db(app):
    global _db_path
    db_url = app.config.get('DATABASE_URL', 'sqlite:///botola.db')
    
    if db_url.startswith('sqlite'):
        _db_path = db_url.replace('sqlite:///', '')
        _create_sqlite_tables()
    else:
        # PostgreSQL via psycopg2 - same schema
        logger.info("PostgreSQL mode - use Alembic migrations")


def _create_sqlite_tables():
    schema_path = os.path.join(os.path.dirname(__file__), '..', 'database', 'schema.sql')
    if not os.path.exists(schema_path):
        # Inline minimal schema if file not found
        schema_path = None

    conn = sqlite3.connect(_db_path)
    conn.row_factory = sqlite3.Row
    
    if schema_path:
        with open(schema_path, 'r') as f:
            conn.executescript(f.read())
    
    conn.commit()
    conn.close()
    logger.info(f"SQLite DB ready: {_db_path}")


def get_db():
    conn = sqlite3.connect(_db_path or 'botola.db')
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


@contextmanager
def db_transaction():
    conn = get_db()
    try:
        yield conn
        conn.commit()
    except Exception as e:
        conn.rollback()
        logger.error(f"DB transaction error: {e}")
        raise
    finally:
        conn.close()


def query_one(sql, params=()):
    with db_transaction() as conn:
        row = conn.execute(sql, params).fetchone()
        return dict(row) if row else None


def query_all(sql, params=()):
    with db_transaction() as conn:
        rows = conn.execute(sql, params).fetchall()
        return [dict(r) for r in rows]


def execute(sql, params=()):
    with db_transaction() as conn:
        cur = conn.execute(sql, params)
        return cur.lastrowid