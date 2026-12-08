"""Vercel Python serverless entrypoint for the Lokara REST API."""

from http.server import BaseHTTPRequestHandler
import os
from pathlib import Path
import sys

ROOT_DIR = str(Path(__file__).resolve().parent.parent)
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

if os.getenv("VERCEL"):
    os.environ.setdefault("LOKARA_UPLOAD_DIR", "/tmp/uploads")
    os.environ.setdefault("LOKARA_DB_PATH", "/tmp/lokara.db")

from lokara.config import Settings
from lokara.db import create_connection, init_db
from lokara.security import PersistentRateLimiter
from lokara.server import make_handler
from lokara.services import LokaraService

_settings = Settings()
_settings.ensure_dirs()
_conn = create_connection(_settings.effective_dsn())
init_db(_conn, enable_postgis=_settings.enable_postgis)
_service = LokaraService(_conn, _settings)
_limiter = PersistentRateLimiter(_conn)
_BaseHandler = make_handler(_service, _limiter, _settings)


class handler(_BaseHandler, BaseHTTPRequestHandler):
    """Vercel-compatible HTTP request handler delegating to Lokara's handler."""
