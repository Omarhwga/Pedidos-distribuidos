"""
database.py  ·  Gestión de conexiones con tolerancia a fallos.

Estrategia maestro / esclavo:
  - Escrituras  → siempre al maestro.
  - Lecturas     → esclavo si está disponible, fallback al maestro automático.

Reintentos con backoff exponencial ante OperationalError de MySQL,
garantizando que fallos transitorios de red no colapsen la aplicación.
"""
import time
import logging
from functools import wraps
from contextlib import contextmanager

from sqlalchemy import create_engine, text, event
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from sqlalchemy.exc import OperationalError
from fastapi import HTTPException

from config import get_settings

logger   = logging.getLogger("db")
settings = get_settings()

# ─── Engines ──────────────────────────────────────────────────────────────────
def _build_engine(url: str, label: str):
    return create_engine(
        url,
        pool_size=settings.DB_POOL_SIZE,
        max_overflow=settings.DB_MAX_OVERFLOW,
        pool_timeout=settings.DB_POOL_TIMEOUT,
        pool_pre_ping=True,           # descarta conexiones muertas antes de usarlas
        pool_recycle=3600,            # recicla conexiones cada hora
        echo=False,
        connect_args={"connect_timeout": 5},
    )

master_engine = _build_engine(settings.master_url, "master")
slave_engine  = _build_engine(settings.slave_url,  "slave") if settings.DB_SLAVE_ENABLED else None

MasterSession = sessionmaker(bind=master_engine, autocommit=False, autoflush=False)
SlaveSession  = sessionmaker(bind=slave_engine,  autocommit=False, autoflush=False) \
                if slave_engine else None


# ─── Base ORM ─────────────────────────────────────────────────────────────────
class Base(DeclarativeBase):
    pass


# ─── Backoff exponencial ──────────────────────────────────────────────────────
def with_db_retry(func):
    """
    Decorador: reintenta la función hasta DB_RETRY_MAX veces ante OperationalError.
    Espera base × 2^intento segundos entre intentos.
    Lanza HTTP 503 si todos los intentos fallan.
    """
    @wraps(func)
    def wrapper(*args, **kwargs):
        last_exc = None
        for attempt in range(1, settings.DB_RETRY_MAX + 1):
            try:
                return func(*args, **kwargs)
            except OperationalError as exc:
                last_exc = exc
                delay = settings.DB_RETRY_DELAY * (2 ** (attempt - 1))
                logger.warning(
                    "[%s] DB OperationalError (intento %d/%d) — reintentando en %.1fs. %s",
                    settings.NODE_NAME, attempt, settings.DB_RETRY_MAX, delay, exc
                )
                time.sleep(delay)
        logger.error("[%s] BD no disponible tras %d intentos.", settings.NODE_NAME, settings.DB_RETRY_MAX)
        raise HTTPException(
            status_code=503,
            detail={
                "error": "base_de_datos_no_disponible",
                "nodo": settings.NODE_NAME,
                "intentos": settings.DB_RETRY_MAX,
            },
        ) from last_exc
    return wrapper


# ─── Dependency injection para FastAPI ───────────────────────────────────────
def get_master_db():
    """Sesión de escritura — siempre al maestro."""
    db = MasterSession()
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def get_read_db():
    """
    Sesión de lectura — esclavo con fallback al maestro.
    Si el esclavo no está disponible o no está configurado, usa el maestro.
    """
    if SlaveSession:
        db = SlaveSession()
        try:
            db.execute(text("SELECT 1"))   # comprueba la conexión
            try:
                yield db
            finally:
                db.close()
            return
        except OperationalError:
            db.close()
            logger.warning("[%s] Esclavo no disponible — usando maestro para lectura.", settings.NODE_NAME)

    db = MasterSession()
    try:
        yield db
    finally:
        db.close()


# ─── Verificación de conectividad (para health-check) ─────────────────────────
def check_db_connection() -> dict:
    """Retorna dict con estado de conectividad de maestro y esclavo."""
    result = {"master": False, "slave": False, "slave_configured": settings.DB_SLAVE_ENABLED}
    try:
        with master_engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        result["master"] = True
    except Exception as exc:
        logger.error("Master DB unreachable: %s", exc)

    if slave_engine:
        try:
            with slave_engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            result["slave"] = True
        except Exception:
            pass

    return result
