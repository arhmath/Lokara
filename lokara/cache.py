"""Lightweight Upstash Redis REST client with fail-open fallback."""

import json
import logging
import time
import urllib.error
import urllib.parse
import urllib.request

_LOG = logging.getLogger(__name__)


class UpstashRedisClient:
    """Minimal Upstash Redis REST client using stdlib urllib (serverless-safe)."""

    def __init__(
        self,
        rest_url: str,
        rest_token: str,
        timeout: float = 1.5,
        opener=urllib.request.urlopen,
    ) -> None:
        self.base_url = rest_url.rstrip("/")
        self.rest_token = rest_token.strip()
        self.timeout = timeout
        self._opener = opener

    def _request(self, path: str, body: bytes | None = None, method: str = "POST"):
        req = urllib.request.Request(
            f"{self.base_url}{path}",
            data=body,
            headers={
                "Authorization": f"Bearer {self.rest_token}",
                "Content-Type": "application/json",
            },
            method=method,
        )
        try:
            with self._opener(req, timeout=self.timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError, ValueError) as exc:
            _LOG.warning("Upstash Redis request failed (%s): %s", path, exc)
            return None

    def _cmd(self, *args):
        res = self._request("/", body=json.dumps(list(args)).encode("utf-8"), method="POST")
        if isinstance(res, dict) and "result" in res:
            return res["result"]
        return None

    def get_json(self, key: str):
        encoded = urllib.parse.quote(key, safe="")
        res = self._request(f"/get/{encoded}", method="GET")
        if not isinstance(res, dict) or res.get("result") is None:
            return None
        raw = res["result"]
        try:
            return json.loads(raw) if isinstance(raw, str) else raw
        except json.JSONDecodeError:
            return None

    def set_json(self, key: str, value, ttl_seconds: int) -> bool:
        payload = json.dumps(value, separators=(",", ":"))
        return self._cmd("SET", key, payload, "EX", str(max(1, int(ttl_seconds)))) == "OK"

    def set_flag(self, key: str, ttl_seconds: int) -> bool:
        return self._cmd("SET", key, "1", "EX", str(max(1, int(ttl_seconds)))) == "OK"

    def exists(self, key: str) -> bool | None:
        val = self._cmd("EXISTS", key)
        if val is None:
            return None
        return int(val) > 0

    def delete(self, *keys: str) -> None:
        if keys:
            self._cmd("DEL", *keys)

    def incr(self, key: str) -> int | None:
        val = self._cmd("INCR", key)
        return int(val) if val is not None else None

    def get_auth_state(self, revoked_key: str | None, user_key: str | None) -> tuple[bool | None, dict | None]:
        """Fetch token revocation flag and cached user profile in a single pipeline round-trip."""
        if revoked_key and user_key:
            res = self._request(
                "/pipeline",
                body=json.dumps([["EXISTS", revoked_key], ["GET", user_key]]).encode("utf-8"),
                method="POST",
            )
            if not isinstance(res, list) or len(res) < 2:
                return None, None
            rev_item, usr_item = res[0], res[1]
            revoked: bool | None = None
            if isinstance(rev_item, dict) and rev_item.get("result") is not None:
                revoked = int(rev_item["result"]) > 0
            cached_user: dict | None = None
            if isinstance(usr_item, dict) and usr_item.get("result") is not None:
                raw = usr_item["result"]
                try:
                    parsed = json.loads(raw) if isinstance(raw, str) else raw
                    if isinstance(parsed, dict):
                        cached_user = parsed
                except json.JSONDecodeError:
                    cached_user = None
            return revoked, cached_user
        revoked_only = self.exists(revoked_key) if revoked_key else None
        user_only = self.get_json(user_key) if user_key else None
        return revoked_only, user_only if isinstance(user_only, dict) else None

    def rate_limit(self, key: str, limit: int, window_seconds: int) -> tuple[bool, int] | None:
        now = int(time.time())
        window_start = now - (now % window_seconds)
        bucket = f"lokara:rl:{key}:{window_start}"
        res = self._request(
            "/pipeline",
            body=json.dumps([["INCR", bucket], ["EXPIRE", bucket, str(window_seconds), "NX"]]).encode("utf-8"),
            method="POST",
        )
        if not isinstance(res, list) or not res or not isinstance(res[0], dict) or "result" not in res[0]:
            return None
        hits = int(res[0]["result"])
        if hits > limit:
            retry_after = max(1, (window_start + window_seconds) - now)
            return False, retry_after
        return True, 0


def create_redis_client(settings) -> UpstashRedisClient | None:
    url = getattr(settings, "upstash_redis_rest_url", "").strip()
    token = getattr(settings, "upstash_redis_rest_token", "").strip()
    if url and token:
        return UpstashRedisClient(url, token)
    return None
