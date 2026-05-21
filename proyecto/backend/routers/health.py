"""
routers/health.py  ·  Endpoints de salud y métricas del nodo.
Consumidos por NGINX (health-check) y por el panel de monitoreo del frontend.
"""
import time
import psutil
from collections import deque
from datetime import datetime
from typing import Optional

from fastapi import APIRouter
from database import check_db_connection
from config import get_settings
from schemas import NodeStatus

router   = APIRouter(tags=["Health & Metrics"])
settings = get_settings()

# ─── Estado en memoria del nodo ───────────────────────────────────────────────
_start_time:       float          = time.time()
_request_count:    int            = 0
_last_request_ts:  Optional[datetime] = None
# Circular buffer de métricas (300 entradas ≈ 25 min con polling de 5s)
_metrics_buffer: deque = deque(maxlen=300)


def record_request(duration_ms: float, endpoint: str, status_code: int):
    """Llamado desde el middleware para registrar cada request."""
    global _request_count, _last_request_ts
    _request_count += 1
    _last_request_ts = datetime.utcnow()
    _metrics_buffer.append({
        "timestamp": _last_request_ts.isoformat(),
        "nodo":       settings.NODE_NAME,
        "endpoint":   endpoint,
        "duracion_ms": round(duration_ms, 2),
        "status_code": status_code,
    })


# ─── Endpoints ────────────────────────────────────────────────────────────────

@router.get("/health", summary="Health-check para NGINX")
def health_check():
    """Endpoint mínimo para el health-check del balanceador de carga."""
    db_status = check_db_connection()
    if not db_status["master"]:
        from fastapi.responses import JSONResponse
        return JSONResponse(
            status_code=503,
            content={"status": "unhealthy", "nodo": settings.NODE_NAME, "db": db_status},
        )
    return {"status": "healthy", "nodo": settings.NODE_NAME}


@router.get("/status", response_model=NodeStatus, summary="Estado completo del nodo")
def node_status():
    """
    Retorna métricas detalladas del nodo:
    - conectividad BD maestro / esclavo
    - CPU y memoria del proceso
    - contador de requests y uptime
    Consumido por el panel de monitoreo del frontend.
    """
    db_status  = check_db_connection()
    proc       = psutil.Process()
    mem_info   = proc.memory_percent()
    cpu_pct    = psutil.cpu_percent(interval=0.1)
    uptime     = time.time() - _start_time

    db_master = db_status["master"]
    db_slave  = db_status.get("slave", False)

    if db_master:
        estado = "online" if (not settings.DB_SLAVE_ENABLED or db_slave) else "degradado"
    else:
        estado = "offline"

    return NodeStatus(
        nodo=settings.NODE_NAME,
        estado=estado,
        db_master=db_master,
        db_slave=db_slave,
        db_slave_activo=settings.DB_SLAVE_ENABLED,
        cpu_percent=round(cpu_pct, 1),
        memoria_percent=round(mem_info, 1),
        requests_totales=_request_count,
        ultimo_request=_last_request_ts,
        uptime_segundos=round(uptime, 1),
        timestamp=datetime.utcnow(),
    )


@router.get("/metrics/history", summary="Historial de métricas (últimas 300 entradas)")
def metrics_history(
    nodo:   Optional[str] = None,
    limit:  int           = 100,
):
    """
    Retorna el historial de métricas en memoria para el panel de monitoreo.
    No persiste en BD para no añadir latencia a las mediciones.
    """
    data = list(_metrics_buffer)
    if nodo:
        data = [m for m in data if m["nodo"] == nodo]
    return {
        "nodo":    settings.NODE_NAME,
        "total":   len(data),
        "metrics": data[-limit:],
    }
