from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional

from pydantic import AliasChoices, Field

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    DATABASE_URL: str = "postgresql://switch:switch_dev_password@localhost:5433/switch_dev"
    # backend/core calls the same key OPEN_ROUTER_API_KEY, so either name works.
    OPENROUTER_API_KEY: Optional[str] = Field(None, validation_alias=AliasChoices("OPENROUTER_API_KEY", "OPEN_ROUTER_API_KEY"))
    # Off unless asked for, because it sends bank narrations to a third party.
    ANALYSIS_USE_LLM: bool = False
    PORT: int = 8000
    HOST: str = "0.0.0.0"
    # Shared secret that only backend/core sends (see backend/core/src/rest/analysis.ts).
    # This service previously allowed any origin with no auth at all — anyone who knew
    # an account UUID could read its subscriptions/anomalies/forecasts directly, since
    # account IDs are not secrets. backend/core already owns the real auth (Supabase
    # session + account-ownership check); this key just ensures only that proxy, not a
    # browser or anything else, can reach this service directly.
    INTERNAL_SERVICE_KEY: Optional[str] = None
    CORE_SERVICE_ORIGIN: str = "http://localhost:3001"

settings = Settings()
