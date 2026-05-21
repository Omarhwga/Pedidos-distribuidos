"""
repositories/pedido_repository.py
Acceso a datos con patrón Repository.
Toda lógica de consulta SQL está aquí; los servicios no tocan SQLAlchemy.
"""
from __future__ import annotations
from typing import Optional
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import desc

from models import Pedido, ItemPedido, HistorialEstado, Cliente
from schemas import PedidoCreate, CambioEstado
from config import get_settings
from database import with_db_retry

settings = get_settings()


class PedidoRepository:

    # ── Lectura ───────────────────────────────────────────────────────────
    @staticmethod
    @with_db_retry
    def get_all(db: Session, skip: int = 0, limit: int = 100,
                estado: Optional[str] = None) -> list[Pedido]:
        q = (
            db.query(Pedido)
            .options(joinedload(Pedido.cliente))
            .order_by(desc(Pedido.created_at))
        )
        if estado:
            q = q.filter(Pedido.estado == estado)
        return q.offset(skip).limit(limit).all()

    @staticmethod
    @with_db_retry
    def get_by_id(db: Session, pedido_id: int) -> Optional[Pedido]:
        return (
            db.query(Pedido)
            .options(
                joinedload(Pedido.cliente),
                joinedload(Pedido.items),
                joinedload(Pedido.historial),
            )
            .filter(Pedido.id == pedido_id)
            .first()
        )

    @staticmethod
    @with_db_retry
    def count(db: Session, estado: Optional[str] = None) -> int:
        q = db.query(Pedido)
        if estado:
            q = q.filter(Pedido.estado == estado)
        return q.count()

    # ── Escritura ─────────────────────────────────────────────────────────
    @staticmethod
    @with_db_retry
    def create(db: Session, data: PedidoCreate) -> Pedido:
        total = sum(
            float(item.cantidad) * float(item.precio_unitario)
            for item in data.items
        )
        pedido = Pedido(
            cliente_id=data.cliente_id,
            notas=data.notas,
            total=round(total, 2),
            nodo_origen=settings.NODE_NAME,
        )
        db.add(pedido)
        db.flush()  # obtener el id antes del commit

        for item_data in data.items:
            db.add(ItemPedido(
                pedido_id=pedido.id,
                producto=item_data.producto,
                cantidad=item_data.cantidad,
                precio_unitario=item_data.precio_unitario,
            ))

        # Primer registro en historial
        db.add(HistorialEstado(
            pedido_id=pedido.id,
            estado_anterior=None,
            estado_nuevo="pendiente",
            nodo=settings.NODE_NAME,
        ))
        db.commit()
        db.refresh(pedido)
        return pedido

    @staticmethod
    @with_db_retry
    def update_estado(db: Session, pedido: Pedido, nuevo_estado: str) -> Pedido:
        anterior = pedido.estado
        pedido.estado = nuevo_estado
        db.add(HistorialEstado(
            pedido_id=pedido.id,
            estado_anterior=anterior,
            estado_nuevo=nuevo_estado,
            nodo=settings.NODE_NAME,
        ))
        db.commit()
        db.refresh(pedido)
        return pedido

    @staticmethod
    @with_db_retry
    def update_notas(db: Session, pedido: Pedido, notas: Optional[str]) -> Pedido:
        pedido.notas = notas
        db.commit()
        db.refresh(pedido)
        return pedido

    @staticmethod
    @with_db_retry
    def delete(db: Session, pedido: Pedido) -> None:
        db.delete(pedido)
        db.commit()


class ClienteRepository:

    @staticmethod
    @with_db_retry
    def get_all(db: Session) -> list[Cliente]:
        return db.query(Cliente).order_by(Cliente.nombre).all()

    @staticmethod
    @with_db_retry
    def get_by_id(db: Session, cliente_id: int) -> Optional[Cliente]:
        return db.query(Cliente).filter(Cliente.id == cliente_id).first()

    @staticmethod
    @with_db_retry
    def create(db: Session, nombre: str, email: str, telefono: Optional[str] = None) -> Cliente:
        cliente = Cliente(nombre=nombre, email=email, telefono=telefono)
        db.add(cliente)
        db.commit()
        db.refresh(cliente)
        return cliente
