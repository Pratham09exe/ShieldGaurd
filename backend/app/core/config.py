from pydantic_settings import BaseSettings, SettingsConfigDict
from dotenv import load_dotenv

load_dotenv()

class Settings(BaseSettings):
    PROJECT_NAME: str = "ShieldGuard API"
    JWT_SECRET_KEY: str = "your-secret-key-change-it"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    QUARANTINE_VAULT_KEY: str = "YSIG2VXnGRXVApfDMIyvxZFZNG6mOF7-ILv3TadJhjw="
    GEMINI_API_KEY: str = "" # User to provide in .env
    
    # Database Configuration
    mysql_DATABASE_URL: str = "postgresql+psycopg2://postgres:postgres@localhost:5432/postgres"
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )
    
    @property
    def DATABASE_URL(self) -> str:
        return self.mysql_DATABASE_URL



    
    CORS_ORIGINS: list = [
        "http://localhost:3000", 
        "http://localhost:3001", 
        "http://localhost:3002", 
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
        "http://127.0.0.1:3002",
        "http://127.0.0.1:5173"
    ]

settings = Settings()
