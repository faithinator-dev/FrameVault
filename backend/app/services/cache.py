from datetime import datetime, timedelta, timezone
import hashlib
import logging
from typing import Any, Optional

from supabase import Client, create_client

from app.config import get_settings

logger = logging.getLogger(__name__)

_supabase_client: Optional[Client] = None


def _get_supabase() -> Optional[Client]:
    global _supabase_client
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_service_role_key:
        return None
    if _supabase_client is None:
        _supabase_client = create_client(
            settings.supabase_url,
            settings.supabase_service_role_key,
        )
    return _supabase_client


def build_cache_key(
    q: str,
    media_type: str,
    orientation: str,
    category: str,
    page: int,
    per_page: int,
) -> str:
    raw = f"v1|{q.strip().lower()}|{media_type}|{orientation}|{category}|{page}|{per_page}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def get_cached_search(cache_key: str) -> Optional[dict[str, Any]]:
    client = _get_supabase()
    if client is None:
        return None
    try:
        now_iso = datetime.now(timezone.utc).isoformat()
        response = (
            client.table("search_cache")
            .select("response_data, expires_at")
            .eq("cache_key", cache_key)
            .gt("expires_at", now_iso)
            .limit(1)
            .execute()
        )
        rows = response.data or []
        if not rows:
            return None
        return rows[0]["response_data"]
    except Exception as exc:
        logger.warning("Failed reading search_cache from Supabase: %s", exc)
        return None


def set_cached_search(cache_key: str, payload: dict[str, Any]) -> None:
    client = _get_supabase()
    if client is None:
        return
    settings = get_settings()
    expires_at = (
        datetime.now(timezone.utc) + timedelta(hours=settings.cache_ttl_hours)
    ).isoformat()
    try:
        client.table("search_cache").upsert(
            {
                "cache_key": cache_key,
                "response_data": payload,
                "expires_at": expires_at,
            },
            on_conflict="cache_key",
        ).execute()
    except Exception as exc:
        logger.warning("Failed writing search_cache to Supabase: %s", exc)
