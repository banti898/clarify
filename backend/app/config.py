from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file='.env',
        env_file_encoding='utf-8',
        extra='ignore',
    )

    app_name: str = 'clarify'
    environment: str = 'development'
    api_host: str = '0.0.0.0'
    api_port: int = 8000

    # MongoDB (Local localhost:27017 or MongoDB Atlas URI)
    mongodb_uri: str = 'mongodb://localhost:27017'
    mongodb_db: str = 'clarify'

    # CORS
    allowed_origins: str = 'http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173,http://127.0.0.1:5174'

    # Scanner limits
    max_crawl_pages: int = 10
    http_timeout_seconds: float = 15.0
    browser_timeout_ms: int = 22000
    enable_headless_browser: bool = True
    enable_pagespeed_fallback: bool = True
    prefer_pagespeed_when_configured: bool = True
    pagespeed_api_key: str = ''
    pagespeed_timeout_seconds: float = 40.0

    # Open IP Rate Limiting
    rate_limit_per_minute: int = 10

    # SMTP via Google App Password
    smtp_host: str = 'smtp.gmail.com'
    smtp_port: int = 587
    smtp_user: str = ''
    smtp_app_password: str = ''
    smtp_from_name: str = 'Clarify Audits'

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.allowed_origins.split(',') if origin.strip()]

    @property
    def smtp_configured(self) -> bool:
        return bool(self.smtp_user.strip() and self.smtp_app_password.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
