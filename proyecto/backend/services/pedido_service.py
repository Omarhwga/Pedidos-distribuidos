"""
services/pedido_service.py
Lógica de negocio: validaciones, máquina de estados y orquestación.
Los routers no contienen lógica; toda pasa aquí.
"""
from fastapi import HTTPException
from sqlalchemy.orm import Session

from models import Pedido
from schemas import PedidoCreate, PedidoUpdate, TRANSICIONES_VALIDAS
from repositories.pedido_repository import PedidoRepository, ClienteRepository


class PedidoService:

    # ─── Consulta ────────────────────────────────────────────────────────
    @staticmethod
    def listar(db: Session, skip: int = 0, limit: int = 100, estado=None):
        return PedidoRepository.get_all(db, skip, limit, estado)

    @staticmethod
    def obtener(db: Session, pedido_id: int) -> Pedido:
        pedido = PedidoRepository.get_by_id(db, pedido_id)
        if not pedido:
            raise HTTPException(status_code=404, detail=f"Pedido #{pedido_id} no encontrado.")
        return pedido

    # ─── Creación ────────────────────────────────────────────────────────
    @staticmethod
    def crear(db: Session, data: PedidoCreate) -> Pedido:
        # Verificar que el cliente existe
        cliente = ClienteRepository.get_by_id(db, data.cliente_id)
        if not cliente:
            raise HTTPException(
                status_code=404,
                detail=f"Cliente #{data.cliente_id} no existe. Cree el cliente primero."
            )
        return PedidoRepository.create(db, data)

    # ─── Transición de estado (máquina de estados) ────────────────────────
    @staticmethod
    def cambiar_estado(db: Session, pedido_id: int, nuevo_estado: str) -> Pedido:
        pedido = PedidoService.obtener(db, pedido_id)
        estado_actual = pedido.estado

        permitidos = TRANSICIONES_VALIDAS.get(estado_actual, set())
        if nuevo_estado not in permitidos:
            raise HTTPException(
                status_code=422,
                detail={
                    "error": "transicion_invalida",
                    "estado_actual": estado_actual,
                    "estado_solicitado": nuevo_estado,
                    "transiciones_permitidas": sorted(permitidos),
                    "mensaje": (
                        f"No es posible pasar de '{estado_actual}' a '{nuevo_estado}'. "
                        f"Transiciones válidas desde '{estado_actual}': {sorted(permitidos) or 'ninguna'}."
                    ),
                },
            )
        return PedidoRepository.update_estado(db, pedido, nuevo_estado)

    # ─── Actualización de notas ──────────────────────────────────────────
    @staticmethod
    def actualizar(db: Session, pedido_id: int, data: PedidoUpdate) -> Pedido:
        pedido = PedidoService.obtener(db, pedido_id)
        return PedidoRepository.update_notas(db, pedido, data.notas)

    # ─── Eliminación ─────────────────────────────────────────────────────
    @staticmethod
    def eliminar(db: Session, pedido_id: int) -> dict:
        pedido = PedidoService.obtener(db, pedido_id)
        PedidoRepository.delete(db, pedido)
        return {"mensaje": f"Pedido #{pedido_id} eliminado correctamente."}
