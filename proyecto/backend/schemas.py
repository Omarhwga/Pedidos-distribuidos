"""
schemas.py  ·  Compatible con pydantic v2.
"""
from __future__ import annotations
from datetime import datetime
from decimal import Decimal
from typing import Optional
from pydantic import BaseModel, Field, field_validator

ESTADOS_VALIDOS = {"pendiente", "en_proceso", "enviado", "entregado", "cancelado"}

TRANSICIONES_VALIDAS: dict[str, set[str]] = {
    "pendiente":  {"en_proceso", "cancelado"},
    "en_proceso": {"enviado",    "cancelado"},
    "enviado":    {"entregado"},
    "entregado":  set(),
    "cancelado":  set(),
}

class ClienteBase(BaseModel):
    nombre:   str = Field(..., min_length=2, max_length=100)
    email:    str
    telefono: Optional[str] = Field(None, max_length=20)

class ClienteCreate(ClienteBase):
    pass

class ClienteOut(ClienteBase):
    id:         int
    created_at: datetime
    model_config = {"from_attributes": True}

class ItemPedidoBase(BaseModel):
    producto:        str     = Field(..., min_length=1, max_length=200)
    cantidad:        int     = Field(..., gt=0)
    precio_unitario: Decimal = Field(..., gt=0)

class ItemPedidoCreate(ItemPedidoBase):
    pass

class ItemPedidoOut(ItemPedidoBase):
    id:       int
    subtotal: float
    model_config = {"from_attributes": True}

class PedidoCreate(BaseModel):
    cliente_id: int = Field(..., gt=0)
    notas:      Optional[str] = None
    items:      list[ItemPedidoCreate] = Field(..., min_length=1)

class PedidoUpdate(BaseModel):
    notas: Optional[str] = None

class CambioEstado(BaseModel):
    estado_nuevo: str

    @field_validator("estado_nuevo")
    @classmethod
    def validar_estado(cls, v: str) -> str:
        if v not in ESTADOS_VALIDOS:
            raise ValueError(f"Estado inválido. Valores aceptados: {sorted(ESTADOS_VALIDOS)}")
        return v

class PedidoOut(BaseModel):
    id:          int
    cliente_id:  int
    estado:      str
    total:       Decimal
    nodo_origen: Optional[str]
    notas:       Optional[str]
    created_at:  datetime
    updated_at:  Optional[datetime]
    cliente:     Optional[ClienteOut]
    items:       list[ItemPedidoOut] = []
    model_config = {"from_attributes": True}

class PedidoListItem(BaseModel):
    id:             int
    cliente_id:     int
    estado:         str
    total:          Decimal
    nodo_origen:    Optional[str]
    created_at:     datetime
    cliente_nombre: Optional[str] = None
    model_config = {"from_attributes": True}

class HistorialOut(BaseModel):
    id:              int
    estado_anterior: Optional[str]
    estado_nuevo:    str
    nodo:            Optional[str]
    changed_at:      datetime
    model_config = {"from_attributes": True}

class NodeStatus(BaseModel):
    nodo:              str
    estado:            str
    db_master:         bool
    db_slave:          bool
    db_slave_activo:   bool
    cpu_percent:       float
    memoria_percent:   float
    requests_totales:  int
    ultimo_request:    Optional[datetime]
    uptime_segundos:   float
    timestamp:         datetime
