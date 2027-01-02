from typing import Literal, Optional
from pydantic import BaseModel, Field


MediaType = Literal["all", "image", "video"]
Orientation = Literal["all", "horizontal", "vertical"]

PIXABAY_CATEGORIES = (
    "all",
    "backgrounds",
    "fashion",
    "nature",
    "science",
    "education",
    "feelings",
    "health",
    "people",
    "religion",
    "places",
    "animals",
    "industry",
    "computer",
    "food",
    "sports",
    "transportation",
    "travel",
    "buildings",
    "business",
    "music",
)


class MediaItem(BaseModel):
    id: str
    pixabay_id: str
    media_type: Literal["image", "video"]
    title_tags: str
    preview_url: str
    large_url: str
    download_url: str
    width: int = Field(ge=1)
    height: int = Field(ge=1)
    duration: Optional[int] = None
    author_name: str
    author_avatar: Optional[str] = None
    page_url: str
    views: int = 0
    downloads: int = 0
    likes: int = 0


class SearchResponse(BaseModel):
    query: str
    media_type: MediaType
    orientation: Orientation
    category: str
    page: int
    per_page: int
    total_hits: int
    total_pages: int
    cached: bool
    items: list[MediaItem]


class ErrorDetail(BaseModel):
    code: str
    message: str
    remediation: str
