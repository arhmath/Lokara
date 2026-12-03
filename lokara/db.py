"""Portable database schema and connection adapter for SQLite and PostgreSQL."""

from datetime import datetime, timezone
import sqlite3
import threading
import uuid

from lokara.constants import INITIAL_CATEGORIES


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('CITIZEN', 'ADMIN')),
    phone TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS revoked_tokens (
    jti TEXT PRIMARY KEY,
    expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS rate_limits (
    bucket_key TEXT PRIMARY KEY,
    window_start INTEGER NOT NULL,
    hit_count INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL,
    is_ai_supported INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY,
    report_code TEXT NOT NULL UNIQUE,
    user_id TEXT NOT NULL REFERENCES users(id),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    category_id TEXT NOT NULL REFERENCES categories(id),
    status TEXT NOT NULL CHECK (status IN (
        'MENUNGGU_VERIFIKASI', 'TERVERIFIKASI', 'DALAM_KOORDINASI',
        'DALAM_PENANGANAN', 'SELESAI', 'DITOLAK', 'DUPLIKAT'
    )),
    priority TEXT CHECK (priority IS NULL OR priority IN ('LOW', 'MEDIUM', 'HIGH')),
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    region TEXT NOT NULL,
    public_location_label TEXT NOT NULL,
    visibility TEXT NOT NULL DEFAULT 'PUBLIC' CHECK (visibility IN ('PUBLIC', 'GENERALIZED', 'RESTRICTED')),
    duplicate_of_report_id TEXT REFERENCES reports(id),
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_category ON reports(category_id);
CREATE INDEX IF NOT EXISTS idx_reports_region ON reports(region);
CREATE INDEX IF NOT EXISTS idx_reports_user ON reports(user_id);

CREATE TABLE IF NOT EXISTS report_images (
    id TEXT PRIMARY KEY,
    report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
    storage_key TEXT NOT NULL UNIQUE,
    image_type TEXT NOT NULL CHECK (image_type IN ('INITIAL', 'PROGRESS', 'COMPLETION')),
    moderation_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (moderation_status IN ('PENDING', 'APPROVED', 'REJECTED')),
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    sha256 TEXT NOT NULL,
    phash TEXT,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS report_status_history (
    id TEXT PRIMARY KEY,
    report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
    actor_user_id TEXT NOT NULL REFERENCES users(id),
    old_status TEXT,
    new_status TEXT NOT NULL,
    note TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS follow_ups (
    id TEXT PRIMARY KEY,
    report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
    responsible_party TEXT NOT NULL,
    coordination_status TEXT NOT NULL,
    description TEXT NOT NULL,
    evidence_reference TEXT,
    confirmation_source TEXT,
    is_public INTEGER NOT NULL DEFAULT 1,
    created_by TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_analyses (
    id TEXT PRIMARY KEY,
    report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
    suggested_category TEXT,
    confidence DOUBLE PRECISION,
    image_quality_result TEXT NOT NULL,
    duplicate_candidate TEXT,
    model_version TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    report_id TEXT REFERENCES reports(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
"""


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def translate_qmark_to_pyformat(sql: str) -> str:
    """Convert SQLite '?' placeholders to psycopg '%s' outside single-quoted literals."""
    out = []
    in_quote = False
    i = 0
    while i < len(sql):
        ch = sql[i]
        if ch == "'":
            if in_quote and i + 1 < len(sql) and sql[i + 1] == "'":
                out.append("''")
                i += 2
                continue
            in_quote = not in_quote
            out.append(ch)
        elif ch == "?" and not in_quote:
            out.append("%s")
        else:
            out.append(ch)
        i += 1
    return "".join(out)


class CompatRow(dict):
    """Row supporting both dict-key access and positional indexing."""

    def __getitem__(self, key):
        if isinstance(key, int):
            return list(self.values())[key]
        return super().__getitem__(key)


class _CursorWrapper:
    def __init__(self, cur) -> None:
        self._cur = cur

    @property
    def rowcount(self) -> int:
        return self._cur.rowcount

    def _wrap(self, row):
        if row is None:
            return None
        if isinstance(row, dict):
            return CompatRow(row)
        return row

    def fetchone(self):
        return self._wrap(self._cur.fetchone())

    def fetchall(self):
        return [self._wrap(r) for r in self._cur.fetchall()]

    def __iter__(self):
        return iter(self.fetchall())


class ThreadSafeSQLiteConnection:
    """Thread-safe SQLite connection wrapper matching PostgresConnection interface."""

    dialect = "sqlite"

    def __init__(self, conn: sqlite3.Connection) -> None:
        self._conn = conn
        self._lock = threading.RLock()

    def execute(self, sql: str, params=()):
        with self._lock:
            return self._conn.execute(sql, params)

    def executescript(self, sql: str) -> None:
        with self._lock:
            self._conn.executescript(sql)

    def commit(self) -> None:
        with self._lock:
            self._conn.commit()

    def rollback(self) -> None:
        with self._lock:
            self._conn.rollback()

    def close(self) -> None:
        with self._lock:
            self._conn.close()


class PostgresConnection:
    """Thread-safe psycopg v3 wrapper translating '?' placeholders to '%s'."""

    dialect = "postgres"

    def __init__(self, raw_conn) -> None:
        self._conn = raw_conn
        self._lock = threading.RLock()

    def execute(self, sql: str, params=()):
        pg_sql = translate_qmark_to_pyformat(sql)
        with self._lock:
            cur = self._conn.execute(pg_sql, params)
            return _CursorWrapper(cur)

    def executescript(self, sql: str) -> None:
        with self._lock:
            for stmt in sql.split(";"):
                cleaned = stmt.strip()
                if cleaned:
                    self._conn.execute(cleaned)

    def commit(self) -> None:
        with self._lock:
            self._conn.commit()

    def rollback(self) -> None:
        with self._lock:
            self._conn.rollback()

    def close(self) -> None:
        with self._lock:
            self._conn.close()


def create_connection(dsn_or_path: str, pg_connect=None):
    if dsn_or_path.startswith(("postgres://", "postgresql://")):
        if pg_connect is not None:
            return PostgresConnection(pg_connect(dsn_or_path))
        try:
            import psycopg
            from psycopg.rows import dict_row
        except ImportError as exc:
            raise RuntimeError("psycopg package is required for PostgreSQL connections") from exc
        raw = psycopg.connect(dsn_or_path, row_factory=dict_row)
        return PostgresConnection(raw)

    conn = sqlite3.connect(dsn_or_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return ThreadSafeSQLiteConnection(conn)


def init_db(conn) -> None:
    conn.executescript(SCHEMA_SQL)
    now = utc_now_iso()
    for slug, name, desc, is_ai in INITIAL_CATEGORIES:
        conn.execute(
            """
            INSERT INTO categories (id, slug, name, description, is_ai_supported, is_active, created_at)
            VALUES (?, ?, ?, ?, ?, 1, ?)
            ON CONFLICT DO NOTHING
            """,
            (str(uuid.uuid4()), slug, name, desc, 1 if is_ai else 0, now),
        )
    defaults = {
        "pilot_regions": "Kota Yogyakarta,Kabupaten Sleman,Kabupaten Bantul,Kabupaten Kulon Progo,Kabupaten Gunungkidul",
        "ai_enabled": "true",
        "auto_approve_initial_images": "false",
        "retention_days": "365",
    }
    for k, v in defaults.items():
        conn.execute(
            "INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING",
            (k, v, now),
        )
    conn.commit()
