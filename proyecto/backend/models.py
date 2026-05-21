"""
models.py  ·  Modelos ORM (SQLAlchemy) del sistema de pedidos.
"""
from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Text, Enum, DECIMAL,
    ForeignKey, DateTime, func
)
from sqlalchemy.orm import relationship
from database import Base

EstadoEnum = Enum(
    "pendiente", "en_proceso", "enviado", "entregado", "cancelado",
    name="estado_pedido"
)


class Cliente(Base):
    __tablename__ = "clientes"

    id         = Column(Integer, primary_key=True, index=True)
    nombre     = Column(String(100), nullable=False)
    email      = Column(String(150), unique=True, nullable=False, index=True)
    telefono   = Column(String(20))
    created_at = Column(DateTime, server_default=func.now())

    pedidos = relationship("Pedido", back_populates="cliente", cascade="all, delete-orphan")


class Pedido(Base):
    __tablename__ = "pedidos"

    id          = Column(Integer, primary_key=True, index=True)
    cliente_id  = Column(Integer, ForeignKey("clientes.id", ondelete="CASCADE"), nullable=False)
    estado      = Column(EstadoEnum, default="pendiente", nullable=False, index=True)
    total       = Column(DECIMAL(10, 2), nullable=False, default=0.00)
    nodo_origen = Column(String(20))
    notas       = Column(Text)
    created_at  = Column(DateTime, server_default=func.now())
    updated_at  = Column(DateTime, server_default=func.now(), onupdate=func.now())

    cliente  = relationship("Cliente", back_populates="pedidos")
    items    = relationship("ItemPedido", back_populates="pedido", cascade="all, delete-orphan")
    historial = relationship("HistorialEstado", back_populates="pedido", cascade="all, delete-orphan")


class ItemPedido(Base):
    __tablename__ = "items_pedido"

    id              = Column(Integer, primary_key=True, index=True)
    pedido_id       = Column(Integer, ForeignKey("pedidos.id", ondelete="CASCADE"), nullable=False)
    producto        = Column(String(200), nullable=False)
    cantidad        = Column(Integer, nullable=False, default=1)
    precio_unitario = Column(DECIMAL(10, 2), nullable=False)

    pedido = relationship("Pedido", back_populates="items")

    @property
    def subtotal(self) -> float:
        return float(self.cantidad) * float(self.precio_unitario)


class HistorialEstado(Base):
    __tablename__ = "historial_estados"

    id              = Column(Integer, primary_key=True, index=True)
    pedido_id       = Column(Integer, ForeignKey("pedidos.id", ondelete="CASCADE"), nullable=False)
    estado_anterior = Column(EstadoEnum, nullable=True)
    estado_nuevo    = Column(EstadoEnum, nullable=False)
    nodo            = Column(String(20))
    changed_at      = Column(DateTime, server_default=func.now())

    pedido = relationship("Pedido", back_populates="historial")
