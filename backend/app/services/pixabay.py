import asyncio
import math
from typing import Any

import httpx

from app.schemas import MediaItem, MediaType, Orientation, SearchResponse

PIXABAY_IMAGE_ENDPOINT = "https://pixabay.com/api/"
PIXABAY_VIDEO_ENDPOINT = "https://pixabay.com/api/videos/"


def _normalize_image_hit(hit: dict[str, Any]) -> MediaItem:
    preview_url = hit.get("webformatURL") or hit.get("previewURL") or ""
    large_url = hit.get("largeImageURL") or hit.get("fullHDURL") or preview_url
    return MediaItem(
        id=f"image-{hit['id']}",
        pixabay_id=str(hit["id"]),
        media_type="image",
        title_tags=hit.get("tags") or "Stock photograph",
        preview_url=preview_url,
        large_url=large_url,
        download_url=large_url,
        width=int(hit.get("imageWidth") or hit.get("webformatWidth") or 1920),
        height=int(hit.get("imageHeight") or hit.get("webformatHeight") or 1280),
        duration=None,
        author_name=hit.get("user") or "Pixabay Contributor",
        author_avatar=hit.get("userImageURL") or None,
        page_url=hit.get("pageURL") or "https://pixabay.com/",
        views=int(hit.get("views") or 0),
        downloads=int(hit.get("downloads") or 0),
        likes=int(hit.get("likes") or 0),
    )


def _select_video_stream(videos: dict[str, Any]) -> tuple[str, str, int, int]:
    large = videos.get("large") or {}
    medium = videos.get("medium") or {}
    small = videos.get("small") or {}
    tiny = videos.get("tiny") or {}

    preview_stream = small.get("url") or medium.get("url") or tiny.get("url") or large.get("url") or ""
    download_stream = large.get("url") or medium.get("url") or small.get("url") or tiny.get("url") or ""

    meta = large if large.get("url") else (medium if medium.get("url") else small)
    width = int(meta.get("width") or 1920)
    height = int(meta.get("height") or 1080)
    return preview_stream, download_stream, width, height


def _normalize_video_hit(hit: dict[str, Any]) -> MediaItem:
    videos = hit.get("videos") or {}
    preview_stream, download_stream, width, height = _select_video_stream(videos)
    thumbnail = (
        (videos.get("medium") or {}).get("thumbnail")
        or (videos.get("small") or {}).get("thumbnail")
        or (videos.get("large") or {}).get("thumbnail")
        or ""
    )
    return MediaItem(
        id=f"video-{hit['id']}",
        pixabay_id=str(hit["id"]),
        media_type="video",
        title_tags=hit.get("tags") or "Stock video clip",
        preview_url=thumbnail or preview_stream,
        large_url=preview_stream or download_stream,
        download_url=download_stream or preview_stream,
        width=width,
        height=height,
        duration=int(hit.get("duration") or 0),
        author_name=hit.get("user") or "Pixabay Contributor",
        author_avatar=hit.get("userImageURL") or None,
        page_url=hit.get("pageURL") or "https://pixabay.com/",
        views=int(hit.get("views") or 0),
        downloads=int(hit.get("downloads") or 0),
        likes=int(hit.get("likes") or 0),
    )


async def _fetch_pixabay(
    client: httpx.AsyncClient,
    url: str,
    params: dict[str, Any],
) -> dict[str, Any]:
    response = await client.get(url, params=params, timeout=12.0)
    response.raise_for_status()
    return response.json()


async def search_pixabay(
    *,
    api_key: str,
    query: str,
    media_type: MediaType,
    orientation: Orientation,
    category: str,
    page: int,
    per_page: int,
) -> SearchResponse:
    base_params: dict[str, Any] = {
        "key": api_key,
        "q": query.strip(),
        "safesearch": "true",
        "page": page,
    }
    if category and category != "all":
        base_params["category"] = category

    async with httpx.AsyncClient() as client:
        if media_type == "image":
            img_params = {**base_params, "per_page": per_page, "image_type": "photo"}
            if orientation != "all":
                img_params["orientation"] = orientation
            data = await _fetch_pixabay(client, PIXABAY_IMAGE_ENDPOINT, img_params)
            items = [_normalize_image_hit(h) for h in data.get("hits", [])]
            total_hits = int(data.get("totalHits") or 0)

        elif media_type == "video":
            vid_params = {**base_params, "per_page": per_page, "video_type": "film"}
            data = await _fetch_pixabay(client, PIXABAY_VIDEO_ENDPOINT, vid_params)
            raw_items = [_normalize_video_hit(h) for h in data.get("hits", [])]
            if orientation == "horizontal":
                items = [i for i in raw_items if i.width >= i.height]
            elif orientation == "vertical":
                items = [i for i in raw_items if i.height > i.width]
            else:
                items = raw_items
            total_hits = int(data.get("totalHits") or 0)

        else:
            half = max(3, per_page // 2)
            img_params = {**base_params, "per_page": half, "image_type": "photo"}
            if orientation != "all":
                img_params["orientation"] = orientation
            vid_params = {**base_params, "per_page": half, "video_type": "all"}

            img_data, vid_data = await asyncio.gather(
                _fetch_pixabay(client, PIXABAY_IMAGE_ENDPOINT, img_params),
                _fetch_pixabay(client, PIXABAY_VIDEO_ENDPOINT, vid_params),
            )
            img_items = [_normalize_image_hit(h) for h in img_data.get("hits", [])]
            vid_items = [_normalize_video_hit(h) for h in vid_data.get("hits", [])]
            if orientation == "horizontal":
                vid_items = [i for i in vid_items if i.width >= i.height]
            elif orientation == "vertical":
                vid_items = [i for i in vid_items if i.height > i.width]

            # Interleave photos and videos evenly
            items: list[MediaItem] = []
            max_len = max(len(img_items), len(vid_items))
            for idx in range(max_len):
                if idx < len(img_items):
                    items.append(img_items[idx])
                if idx < len(vid_items):
                    items.append(vid_items[idx])
            total_hits = int(img_data.get("totalHits") or 0) + int(
                vid_data.get("totalHits") or 0
            )

    total_pages = max(1, min(25, math.ceil(total_hits / per_page))) if total_hits else 1
    return SearchResponse(
        query=query,
        media_type=media_type,
        orientation=orientation,
        category=category,
        page=page,
        per_page=per_page,
        total_hits=total_hits,
        total_pages=total_pages,
        cached=False,
        items=items,
    )
