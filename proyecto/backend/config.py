"""
config.py  ·  Configuración centralizada del nodo backend.
"""
from functools import lru_cache
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    NODE_NAME: str = "node1"
    NODE_PORT: int = 8001

    DB_MASTER_HOST: str = "localhost"
    DB_MASTER_PORT: int = 3306
    DB_MASTER_USER: str = "root"
    DB_MASTER_PASS: str = ""
    DB_NAME:        str = "pedidos_db"

    DB_SLAVE_HOST:    str  = "localhost"
    DB_SLAVE_PORT:    int  = 3307
    DB_SLAVE_USER:    str  = "root"
    DB_SLAVE_PASS:    str  = ""
    DB_SLAVE_ENABLED: bool = False

    DB_POOL_SIZE:    int   = 10
    DB_MAX_OVERFLOW: int   = 5
    DB_POOL_TIMEOUT: int   = 30
    DB_RETRY_MAX:    int   = 5
    DB_RETRY_DELAY:  float = 0.5

    CORS_ORIGINS: list = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    @property
    def master_url(self) -> str:
        return (
            f"mysql+pymysql://{self.DB_MASTER_USER}:{self.DB_MASTER_PASS}"
            f"@{self.DB_MASTER_HOST}:{self.DB_MASTER_PORT}/{self.DB_NAME}"
            "?charset=utf8mb4"
        )

    @property
    def slave_url(self) -> str:
        return (
            f"mysql+pymysql://{self.DB_SLAVE_USER}:{self.DB_SLAVE_PASS}"
            f"@{self.DB_SLAVE_HOST}:{self.DB_SLAVE_PORT}/{self.DB_NAME}"
            "?charset=utf8mb4"
        )

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}


@lru_cache
def get_settings() -> Settings:
    return Settings()
