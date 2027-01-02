from fastapi import APIRouter, HTTPException, Query
import httpx

from app.config import get_settings
from app.schemas import MediaType, Orientation, PIXABAY_CATEGORIES, SearchResponse
from app.services.cache import build_cache_key, get_cached_search, set_cached_search
from app.services.pixabay import search_pixabay

router = APIRouter(prefix="/api", tags=["search"])


@router.get("/search", response_model=SearchResponse)
async def search_media(
    q: str = Query(default="", max_length=100),
    media_type: MediaType = Query(default="all"),
    orientation: Orientation = Query(default="all"),
    category: str = Query(default="all"),
    page: int = Query(default=1, ge=1, le=50),
    per_page: int = Query(default=24, ge=6, le=48),
) -> SearchResponse:
    settings = get_settings()
    if not settings.pixabay_api_key:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "MISSING_API_KEY",
                "message": "Pixabay API key is not configured on the backend server.",
                "remediation": "Set PIXABAY_API_KEY in backend/.env or your hosting environment variables and restart the server.",
            },
        )

    normalized_category = category.strip().lower()
    if normalized_category not in PIXABAY_CATEGORIES:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "INVALID_CATEGORY",
                "message": f"Unsupported category '{category}'.",
                "remediation": "Choose one of Pixabay's supported categories (e.g. nature, business, technology/computer, people) or 'all'.",
            },
        )

    cache_key = build_cache_key(
        q=q,
        media_type=media_type,
        orientation=orientation,
        category=normalized_category,
        page=page,
        per_page=per_page,
    )

    cached_payload = get_cached_search(cache_key)
    if cached_payload is not None:
        cached_payload["cached"] = True
        return SearchResponse(**cached_payload)

    try:
        result = await search_pixabay(
            api_key=settings.pixabay_api_key,
            query=q,
            media_type=media_type,
            orientation=orientation,
            category=normalized_category,
            page=page,
            per_page=per_page,
        )
    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=502,
            detail={
                "code": "UPSTREAM_PIXABAY_ERROR",
                "message": f"Pixabay API returned HTTP {exc.response.status_code}.",
                "remediation": "Verify your PIXABAY_API_KEY is active and within Pixabay's rate limit (100 requests/min).",
            },
        ) from exc
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=504,
            detail={
                "code": "UPSTREAM_TIMEOUT",
                "message": "Unable to reach Pixabay API.",
                "remediation": "Check outbound network connectivity and retry your search.",
            },
        ) from exc

    set_cached_search(cache_key, result.model_dump())
    return result
