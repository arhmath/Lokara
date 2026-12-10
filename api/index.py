"""Vercel Python serverless entrypoint for Lokara AI service."""

from http.server import BaseHTTPRequestHandler
import os
from pathlib import Path
import sys

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

os.environ.setdefault("LOKARA_AI_MODEL_PATH", str(ROOT_DIR / "models" / "lokara_classifier.onnx"))
os.environ.setdefault("LOKARA_AI_LABELS_PATH", str(ROOT_DIR / "models" / "lokara_classifier.labels.json"))

from ai_service.analyzer import get_active_model_version
from ai_service.server import AIHandler

# Warm up ONNX model cache on cold start
get_active_model_version()


class handler(AIHandler, BaseHTTPRequestHandler):
    """Vercel-compatible HTTP request handler delegating to AIHandler."""
