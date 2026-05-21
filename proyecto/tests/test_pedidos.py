"""
tests/test_pedidos.py
Pruebas de integración para los endpoints CRUD de pedidos.
"""
import pytest


class TestCrearPedido:
    def test_crear_pedido_exitoso(self, client, cliente_ejemplo):
        """Creación de pedido con datos válidos devuelve 201 y el objeto completo."""
        payload = {
            "cliente_id": cliente_ejemplo.id,
            "notas": "Entrega urgente",
            "items": [
                {"producto": "Monitor", "cantidad": 1, "precio_unitario": 200000},
                {"producto": "Cable HDMI", "cantidad": 2, "precio_unitario": 15000},
            ],
        }
        res = client.post("/pedidos", json=payload)
        assert res.status_code == 201

        data = res.json()
        assert data["estado"] == "pendiente"
        assert float(data["total"]) == 230000.0
        assert len(data["items"]) == 2
        assert data["nodo_origen"] == "test_node"

    def test_crear_pedido_cliente_inexistente(self, client):
        """Pedido con cliente_id inexistente debe retornar 404."""
        res = client.post("/pedidos", json={
            "cliente_id": 99999,
            "items": [{"producto": "X", "cantidad": 1, "precio_unitario": 10}],
        })
        assert res.status_code == 404

    def test_crear_pedido_sin_items(self, client, cliente_ejemplo):
        """Lista de items vacía debe retornar 422 (validación Pydantic)."""
        res = client.post("/pedidos", json={
            "cliente_id": cliente_ejemplo.id,
            "items": [],
        })
        assert res.status_code == 422


class TestListarPedidos:
    def test_listar_retorna_lista(self, client, pedido_pendiente):
        res = client.get("/pedidos")
        assert res.status_code == 200
        assert isinstance(res.json(), list)
        assert len(res.json()) >= 1

    def test_filtrar_por_estado(self, client, pedido_pendiente):
        res = client.get("/pedidos?estado=pendiente")
        assert res.status_code == 200
        for p in res.json():
            assert p["estado"] == "pendiente"

    def test_filtrar_estado_inexistente(self, client):
        res = client.get("/pedidos?estado=xyz")
        assert res.status_code == 200   # retorna lista vacía, no error

    def test_paginacion(self, client, pedido_pendiente):
        res = client.get("/pedidos?limit=1&skip=0")
        assert res.status_code == 200
        assert len(res.json()) <= 1


class TestObtenerPedido:
    def test_obtener_pedido_existente(self, client, pedido_pendiente):
        pid = pedido_pendiente["id"]
        res = client.get(f"/pedidos/{pid}")
        assert res.status_code == 200
        assert res.json()["id"] == pid

    def test_obtener_pedido_inexistente(self, client):
        res = client.get("/pedidos/99999")
        assert res.status_code == 404


class TestEliminarPedido:
    def test_eliminar_pedido(self, client, pedido_pendiente):
        pid = pedido_pendiente["id"]
        res = client.delete(f"/pedidos/{pid}")
        assert res.status_code == 200
        # Verificar que ya no existe
        assert client.get(f"/pedidos/{pid}").status_code == 404

    def test_eliminar_pedido_inexistente(self, client):
        res = client.delete("/pedidos/99999")
        assert res.status_code == 404
