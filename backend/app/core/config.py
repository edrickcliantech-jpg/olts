from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent

class Settings(BaseSettings):
    OLT_HOST: str
    OLT_USERNAME: str
    OLT_PASSWORD: str
    OLT_PORT: int = 22
    APP_DEBUG: bool = True
    AUTH_ENABLED: bool = False
    SECRET_KEY: str = "dev-secret-key-change-in-production"
    DATABASE_URL: str = "postgresql://postgres:admin123@localhost:5432/smart_isp"

    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env")

settings = Settings()
