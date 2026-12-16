"""Password hashing, JWT auth, token revocation, and sliding-window rate limiting."""

from collections import defaultdict, deque
import hashlib
import hmac
import os
import threading
import time
import uuid

import jwt


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    dk = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32)
    return f"scrypt${salt.hex()}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algo, salt_hex, dk_hex = stored_hash.split("$", 2)
        if algo != "scrypt":
            return False
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(dk_hex)
        actual = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32)
        return hmac.compare_digest(actual, expected)
    except (ValueError, TypeError):
        return False


def create_access_token(user_id: str, role: str, secret: str, exp_seconds: int) -> str:
    now = int(time.time())
    payload = {
        "sub": user_id,
        "role": role,
        "jti": str(uuid.uuid4()),
        "iat": now,
        "exp": now + exp_seconds,
    }
    return jwt.encode(payload, secret, algorithm="HS256")


def decode_access_token(token: str, secret: str) -> dict:
    return jwt.decode(token, secret, algorithms=["HS256"])


class RateLimiter:
    """Thread-safe in-memory sliding window rate limiter."""

    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, key: str, limit: int, window_seconds: int) -> tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            q = self._hits[key]
            while q and q[0] <= cutoff:
                q.popleft()
            if len(q) >= limit:
                retry_after = max(1, int(window_seconds - (now - q[0])) + 1)
                return False, retry_after
            q.append(now)
            return True, 0


class PersistentRateLimiter:
    """Rate limiter using Upstash Redis when configured, falling back to database."""

    def __init__(self, conn, redis_client=None) -> None:
        self._conn = conn
        self._redis = redis_client
        self._lock = threading.Lock()

    def allow(self, key: str, limit: int, window_seconds: int) -> tuple[bool, int]:
        if self._redis is not None:
            res = self._redis.rate_limit(key, limit, window_seconds)
            if res is not None:
                return res

        now = int(time.time())
        window_start = now - (now % window_seconds)
        with self._lock:
            row = self._conn.execute(
                """
                INSERT INTO rate_limits (bucket_key, window_start, hit_count)
                VALUES (?, ?, 1)
                ON CONFLICT(bucket_key) DO UPDATE SET
                    hit_count = CASE
                        WHEN rate_limits.window_start = excluded.window_start THEN rate_limits.hit_count + 1
                        ELSE 1
                    END,
                    window_start = excluded.window_start
                RETURNING hit_count, window_start
                """,
                (key, window_start),
            ).fetchone()
            self._conn.commit()

        hits = int(row["hit_count"]) if isinstance(row, dict) or hasattr(row, "keys") else int(row[0])
        if hits > limit:
            retry_after = max(1, (window_start + window_seconds) - now)
            return False, retry_after
        return True, 0
