"""
routers/pedidos.py  ·  Endpoints CRUD de pedidos y clientes.
"""
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from database import get_master_db, get_read_db
from schemas import (
    PedidoCreate, PedidoUpdate, PedidoOut, PedidoListItem,
    CambioEstado, HistorialOut, ClienteCreate, ClienteOut
)
from services.pedido_service import PedidoService
from repositories.pedido_repository import ClienteRepository

router = APIRouter(prefix="/pedidos", tags=["Pedidos"])
clientes_router = APIRouter(prefix="/clientes", tags=["Clientes"])


# ══════════════════════════════════════════════════════════════════
#  PEDIDOS
# ══════════════════════════════════════════════════════════════════

@router.get("", response_model=list[PedidoListItem])
def listar_pedidos(
    skip:   int           = Query(0,   ge=0),
    limit:  int           = Query(100, ge=1, le=500),
    estado: Optional[str] = Query(None),
    db:     Session       = Depends(get_read_db),
):
    """Lista pedidos con filtro opcional por estado. Usa réplica de lectura."""
    pedidos = PedidoService.listar(db, skip, limit, estado)
    result = []
    for p in pedidos:
        item = PedidoListItem(
            id=p.id,
            cliente_id=p.cliente_id,
            estado=p.estado,
            total=p.total,
            nodo_origen=p.nodo_origen,
            created_at=p.created_at,
            cliente_nombre=p.cliente.nombre if p.cliente else None,
        )
        result.append(item)
    return result


@router.get("/{pedido_id}", response_model=PedidoOut)
def obtener_pedido(
    pedido_id: int,
    db:        Session = Depends(get_read_db),
):
    """Retorna un pedido completo con items e historial."""
    return PedidoService.obtener(db, pedido_id)


@router.post("", response_model=PedidoOut, status_code=201)
def crear_pedido(
    data: PedidoCreate,
    db:   Session = Depends(get_master_db),
):
    """Crea un pedido con sus items. Escritura siempre al maestro."""
    return PedidoService.crear(db, data)


@router.patch("/{pedido_id}", response_model=PedidoOut)
def actualizar_pedido(
    pedido_id: int,
    data:      PedidoUpdate,
    db:        Session = Depends(get_master_db),
):
    """Actualiza las notas de un pedido."""
    return PedidoService.actualizar(db, pedido_id, data)


@router.patch("/{pedido_id}/estado", response_model=PedidoOut)
def cambiar_estado(
    pedido_id:    int,
    data:         CambioEstado,
    db:           Session = Depends(get_master_db),
):
    """
    Aplica una transición de estado validada por la máquina de estados.
    Retorna 422 si la transición no está permitida.
    """
    return PedidoService.cambiar_estado(db, pedido_id, data.estado_nuevo)


@router.delete("/{pedido_id}", status_code=200)
def eliminar_pedido(
    pedido_id: int,
    db:        Session = Depends(get_master_db),
):
    """Elimina un pedido y sus items (cascade). Solo en estado 'cancelado'."""
    return PedidoService.eliminar(db, pedido_id)


@router.get("/{pedido_id}/historial", response_model=list[HistorialOut])
def historial_pedido(
    pedido_id: int,
    db:        Session = Depends(get_read_db),
):
    """Retorna el historial de cambios de estado del pedido."""
    pedido = PedidoService.obtener(db, pedido_id)
    return pedido.historial


# ══════════════════════════════════════════════════════════════════
#  CLIENTES
# ══════════════════════════════════════════════════════════════════

@clientes_router.get("", response_model=list[ClienteOut])
def listar_clientes(db: Session = Depends(get_read_db)):
    return ClienteRepository.get_all(db)


@clientes_router.post("", response_model=ClienteOut, status_code=201)
def crear_cliente(data: ClienteCreate, db: Session = Depends(get_master_db)):
    return ClienteRepository.create(db, data.nombre, data.email, data.telefono)
