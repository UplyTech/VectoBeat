"""Where the bot keeps things."""

from typing import Optional

from pydantic import BaseModel


class RedisConfig(BaseModel):
    """Redis connection configuration for playlist persistence."""

    host: str = "127.0.0.1"
    port: int = 6379
    username: Optional[str] = None
    password: Optional[str] = None
    db: int = 0
    ca_path: Optional[str] = None


class CacheConfig(BaseModel):
    """Caching behaviour for expensive operations."""

    search_enabled: bool = True
    search_ttl_seconds: int = 60
    search_max_entries: int = 200


class SearchLimitsConfig(BaseModel):
    """Dynamic search result sizing."""

    base_results: int = 5
    max_results: int = 10
    min_results: int = 3
    high_latency_threshold_ms: int = 300
