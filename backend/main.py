from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routes.download import router as download_router
from app.routes.search import router as search_router

settings = get_settings()

app = FastAPI(
    title="FrameVault Stock Media API",
    version="1.0.0",
    description="Pixabay stock photo and video search proxy with 24-hour Supabase caching and direct file streaming.",
)

allowed_origins = ["http://localhost:3000", "http://127.0.0.1:3000"]
if settings.frontend_origin:
    for origin in settings.frontend_origin.split(","):
        cleaned = origin.strip().rstrip("/")
        if cleaned and cleaned not in allowed_origins:
            allowed_origins.append(cleaned)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(search_router)
app.include_router(download_router)


@app.get("/health")
async def health_check() -> dict[str, str]:
    return {"status": "ok"}
