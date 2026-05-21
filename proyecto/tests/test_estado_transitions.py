"""
tests/test_estado_transitions.py
Pruebas de la máquina de estados del ciclo de vida del pedido.
"""
import pytest


class TestMaquinaEstados:

    def test_ciclo_completo_exitoso(self, client, pedido_pendiente):
        """
        Prueba el ciclo completo: pendiente → en_proceso → enviado → entregado.
        Cada transición debe devolver 200 y el estado actualizado.
        """
        pid = pedido_pendiente["id"]

        for nuevo_estado in ["en_proceso", "enviado", "entregado"]:
            res = client.patch(f"/pedidos/{pid}/estado",
                               json={"estado_nuevo": nuevo_estado})
            assert res.status_code == 200, f"Falló al pasar a '{nuevo_estado}': {res.json()}"
            assert res.json()["estado"] == nuevo_estado

    def test_cancelar_desde_pendiente(self, client, pedido_pendiente):
        pid = pedido_pendiente["id"]
        res = client.patch(f"/pedidos/{pid}/estado", json={"estado_nuevo": "cancelado"})
        assert res.status_code == 200
        assert res.json()["estado"] == "cancelado"

    def test_cancelar_desde_en_proceso(self, client, pedido_pendiente):
        pid = pedido_pendiente["id"]
        client.patch(f"/pedidos/{pid}/estado", json={"estado_nuevo": "en_proceso"})
        res = client.patch(f"/pedidos/{pid}/estado", json={"estado_nuevo": "cancelado"})
        assert res.status_code == 200
        assert res.json()["estado"] == "cancelado"

    def test_transicion_invalida_retorna_422(self, client, pedido_pendiente):
        """
        Intentar pasar directamente de 'pendiente' a 'entregado' debe
        retornar 422 con detalle de la transición inválida.
        """
        pid = pedido_pendiente["id"]
        res = client.patch(f"/pedidos/{pid}/estado", json={"estado_nuevo": "entregado"})
        assert res.status_code == 422

        detail = res.json()["detail"]
        assert detail["estado_actual"] == "pendiente"
        assert detail["estado_solicitado"] == "entregado"
        assert "transiciones_permitidas" in detail

    def test_no_revertir_estado_cancelado(self, client, pedido_pendiente):
        """Un pedido cancelado no puede volver a ningún estado."""
        pid = pedido_pendiente["id"]
        client.patch(f"/pedidos/{pid}/estado", json={"estado_nuevo": "cancelado"})
        res = client.patch(f"/pedidos/{pid}/estado", json={"estado_nuevo": "pendiente"})
        assert res.status_code == 422

    def test_no_revertir_estado_entregado(self, client, pedido_pendiente):
        """Un pedido entregado es terminal — no admite más cambios."""
        pid = pedido_pendiente["id"]
        for estado in ["en_proceso", "enviado", "entregado"]:
            client.patch(f"/pedidos/{pid}/estado", json={"estado_nuevo": estado})

        res = client.patch(f"/pedidos/{pid}/estado", json={"estado_nuevo": "enviado"})
        assert res.status_code == 422

    def test_estado_invalido_retorna_422(self, client, pedido_pendiente):
        """Estado que no existe en el enum debe ser rechazado por Pydantic."""
        pid = pedido_pendiente["id"]
        res = client.patch(f"/pedidos/{pid}/estado", json={"estado_nuevo": "volando"})
        assert res.status_code == 422

    def test_historial_registra_transiciones(self, client, pedido_pendiente):
        """Cada cambio de estado debe quedar registrado en el historial."""
        pid = pedido_pendiente["id"]
        client.patch(f"/pedidos/{pid}/estado", json={"estado_nuevo": "en_proceso"})
        client.patch(f"/pedidos/{pid}/estado", json={"estado_nuevo": "enviado"})

        res = client.get(f"/pedidos/{pid}/historial")
        assert res.status_code == 200
        historial = res.json()
        # Al menos 3 entradas: creación + 2 cambios
        assert len(historial) >= 3
        estados = [h["estado_nuevo"] for h in historial]
        assert "en_proceso" in estados
        assert "enviado" in estados
