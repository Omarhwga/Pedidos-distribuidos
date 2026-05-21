"""
main.py  ·  Punto de entrada del nodo FastAPI.
Configura CORS, middleware de logging y registra los routers.
"""
import time
import logging
from datetime import datetime

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from config import get_settings
from database import Base, master_engine
from routers.pedidos import router as pedidos_router, clientes_router
from routers.health  import router as health_router, record_request

settings = get_settings()
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(settings.NODE_NAME)

# ─── Crear tablas si no existen (útil en desarrollo) ─────────────────────────
Base.metadata.create_all(bind=master_engine)

# ─── App ──────────────────────────────────────────────────────────────────────
app = FastAPI(
    title=f"Sistema de Pedidos Distribuido — {settings.NODE_NAME}",
    version="1.0.0",
    description=(
        "API REST para gestión de pedidos con tolerancia a fallos. "
        f"Nodo activo: **{settings.NODE_NAME}** (puerto {settings.NODE_PORT})."
    ),
    docs_url="/docs",
    redoc_url="/redoc",
)

# ─── CORS ────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Middleware: logging + métricas ──────────────────────────────────────────
@app.middleware("http")
async def logging_middleware(request: Request, call_next):
    start  = time.time()
    logger.info("→ %s %s", request.method, request.url.path)

    try:
        response = await call_next(request)
    except Exception as exc:
        logger.exception("Error no controlado: %s", exc)
        response = JSONResponse(status_code=500, content={"detail": "Error interno del servidor."})

    duration_ms = (time.time() - start) * 1000
    logger.info(
        "← %s %s  %d  %.1fms  [%s]",
        request.method, request.url.path,
        response.status_code, duration_ms, settings.NODE_NAME,
    )

    # Registrar en buffer de métricas (excluye /health para no saturar)
    if request.url.path not in ("/health", "/metrics/history"):
        record_request(duration_ms, request.url.path, response.status_code)

    # Cabecera personalizada: identifica el nodo que respondió
    response.headers["X-Node"] = settings.NODE_NAME
    return response


# ─── Routers ─────────────────────────────────────────────────────────────────
app.include_router(health_router)
app.include_router(pedidos_router)
app.include_router(clientes_router)


@app.get("/", tags=["Root"])
def root():
    return {
        "nodo":    settings.NODE_NAME,
        "version": "1.0.0",
        "docs":    "/docs",
        "status":  "/status",
    }


# ─── Arranque local ───────────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=settings.NODE_PORT, reload=True)
