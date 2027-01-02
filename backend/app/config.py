from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    pixabay_api_key: str = ""
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    frontend_origin: str = ""
    cache_ttl_hours: int = 24
    port: int = 8000

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
