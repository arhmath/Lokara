"""Application configuration loaded from environment variables."""

from dataclasses import dataclass
import os
from pathlib import Path


@dataclass
class Settings:
    database_url: str = os.getenv("LOKARA_DATABASE_URL", "")
    db_path: str = os.getenv("LOKARA_DB_PATH", "data/lokara.db")
    upload_dir: str = os.getenv("LOKARA_UPLOAD_DIR", "data/uploads")
    jwt_secret: str = os.getenv("LOKARA_JWT_SECRET", "dev-only-change-in-production-secret-key-32b")
    jwt_exp_seconds: int = int(os.getenv("LOKARA_JWT_EXP_SECONDS", "86400"))
    ai_service_url: str = os.getenv("LOKARA_AI_URL", "http://127.0.0.1:8001")
    ai_timeout_seconds: float = float(os.getenv("LOKARA_AI_TIMEOUT", "2.0"))
    ai_api_key: str = os.getenv("LOKARA_AI_API_KEY", "")
    max_upload_bytes: int = int(os.getenv("LOKARA_MAX_UPLOAD_BYTES", str(5 * 1024 * 1024)))
    auth_rate_limit: int = int(os.getenv("LOKARA_AUTH_RATE_LIMIT", "20"))
    report_rate_limit: int = int(os.getenv("LOKARA_REPORT_RATE_LIMIT", "15"))
    rate_window_seconds: int = int(os.getenv("LOKARA_RATE_WINDOW_SECONDS", "60"))
    host: str = os.getenv("LOKARA_HOST", "127.0.0.1")
    port: int = int(os.getenv("LOKARA_PORT", "8000"))
    cors_origins: str = os.getenv("LOKARA_CORS_ORIGINS", "*")
    supabase_url: str = os.getenv("LOKARA_SUPABASE_URL", "")
    supabase_service_key: str = os.getenv("LOKARA_SUPABASE_SERVICE_KEY", "")
    supabase_storage_bucket: str = os.getenv("LOKARA_SUPABASE_BUCKET", "lokara-evidence")
    upstash_redis_rest_url: str = os.getenv("UPSTASH_REDIS_REST_URL", "")
    upstash_redis_rest_token: str = os.getenv("UPSTASH_REDIS_REST_TOKEN", "")
    enable_postgis: bool = os.getenv("LOKARA_ENABLE_POSTGIS", "true").lower() in ("1", "true", "yes")

    def effective_dsn(self) -> str:
        return self.database_url.strip() or self.db_path

    def ensure_dirs(self) -> None:
        if not self.database_url.strip() and self.db_path != ":memory:":
            Path(self.db_path).parent.mkdir(parents=True, exist_ok=True)
        Path(self.upload_dir).mkdir(parents=True, exist_ok=True)
