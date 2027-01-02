import re
from urllib.parse import urlparse

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import StreamingResponse
import httpx

router = APIRouter(prefix="/api", tags=["download"])

ALLOWED_DOWNLOAD_HOSTS = {
    "pixabay.com",
    "cdn.pixabay.com",
    "i.vimeocdn.com",
    "player.vimeo.com",
    "vod-progressive.akamaized.net",
}


def _is_allowed_media_url(raw_url: str) -> bool:
    parsed = urlparse(raw_url)
    if parsed.scheme != "https":
        return False
    hostname = (parsed.hostname or "").lower()
    return any(
        hostname == allowed or hostname.endswith(f".{allowed}")
        for allowed in ALLOWED_DOWNLOAD_HOSTS
    )


def _safe_filename(raw_name: str, media_type: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9._-]+", "-", raw_name.strip()).strip("-")
    if not cleaned:
        cleaned = "pixabay-media"
    ext = ".mp4" if media_type == "video" else ".jpg"
    if not cleaned.lower().endswith((".jpg", ".jpeg", ".png", ".mp4", ".webm")):
        cleaned = f"{cleaned}{ext}"
    return cleaned[:100]


@router.get("/download")
async def download_media(
    url: str = Query(..., min_length=12, max_length=2048),
    filename: str = Query(default="pixabay-asset"),
    media_type: str = Query(default="image", pattern="^(image|video)$"),
) -> StreamingResponse:
    if not _is_allowed_media_url(url):
        raise HTTPException(
            status_code=400,
            detail={
                "code": "INVALID_MEDIA_URL",
                "message": "Download URL must point to a verified Pixabay CDN HTTPS asset.",
                "remediation": "Select a valid photo or video item from search results and try downloading again.",
            },
        )

    safe_name = _safe_filename(filename, media_type)

    client = httpx.AsyncClient(follow_redirects=True, timeout=30.0)
    try:
        upstream_req = client.build_request("GET", url)
        upstream_resp = await client.send(upstream_req, stream=True)
        upstream_resp.raise_for_status()
    except httpx.HTTPError as exc:
        await client.aclose()
        raise HTTPException(
            status_code=502,
            detail={
                "code": "DOWNLOAD_STREAM_FAILED",
                "message": "Failed to fetch the media asset from Pixabay CDN.",
                "remediation": "Retry the download or open the asset page on Pixabay directly.",
            },
        ) from exc

    content_type = upstream_resp.headers.get(
        "content-type",
        "video/mp4" if media_type == "video" else "image/jpeg",
    )

    async def stream_generator():
        try:
            async for chunk in upstream_resp.aiter_bytes(chunk_size=65536):
                yield chunk
        finally:
            await upstream_resp.aclose()
            await client.aclose()

    headers = {
        "Content-Disposition": f'attachment; filename="{safe_name}"',
        "Cache-Control": "private, max-age=3600",
    }
    if content_length := upstream_resp.headers.get("content-length"):
        headers["Content-Length"] = content_length

    return StreamingResponse(
        stream_generator(),
        media_type=content_type,
        headers=headers,
    )
