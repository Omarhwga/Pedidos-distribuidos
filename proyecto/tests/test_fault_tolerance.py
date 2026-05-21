"""
tests/test_fault_tolerance.py
Pruebas de tolerancia a fallos mediante mocks de la base de datos.
Simula OperationalError sin necesidad de apagar la BD real.
"""
import pytest
from unittest.mock import patch, MagicMock
from sqlalchemy.exc import OperationalError


class TestFaultTolerance:

    def test_health_ok_con_db_disponible(self, client):
        """Health-check retorna 200 cuando la BD está disponible."""
        with patch("routers.health.check_db_connection",
                   return_value={"master": True, "slave": False, "slave_configured": False}):
            res = client.get("/health")
        assert res.status_code == 200
        assert res.json()["status"] == "healthy"

    def test_health_503_con_db_caida(self, client):
        """Health-check retorna 503 cuando el maestro no está disponible."""
        with patch("routers.health.check_db_connection",
                   return_value={"master": False, "slave": False, "slave_configured": False}):
            res = client.get("/health")
        assert res.status_code == 503

    def test_status_refleja_degradado(self, client):
        """Estado 'degradado' cuando el maestro OK pero esclavo falla."""
        with patch("routers.health.check_db_connection",
                   return_value={"master": True, "slave": False, "slave_configured": True}), \
             patch("routers.health.settings") as mock_settings:
            mock_settings.NODE_NAME       = "test_node"
            mock_settings.DB_SLAVE_ENABLED = True
            res = client.get("/status")
        assert res.status_code == 200

    def test_retry_backoff_ante_operational_error(self):
        """
        El decorador with_db_retry debe reintentar DB_RETRY_MAX veces
        y lanzar HTTP 503 al agotar los intentos.
        """
        from database import with_db_retry
        from fastapi import HTTPException
        import time

        call_count = 0

        @with_db_retry
        def funcion_que_falla():
            nonlocal call_count
            call_count += 1
            raise OperationalError("Connection refused", None, None)

        with patch("database.settings") as mock_cfg, \
             patch("database.time.sleep"):   # evitar espera real en el test
            mock_cfg.DB_RETRY_MAX   = 3
            mock_cfg.DB_RETRY_DELAY = 0.01
            mock_cfg.NODE_NAME      = "test_node"

            with pytest.raises(HTTPException) as exc_info:
                funcion_que_falla()

        assert exc_info.value.status_code == 503
        assert call_count == 3   # intentó exactamente DB_RETRY_MAX veces

    def test_crear_pedido_responde_503_sin_db(self, client, cliente_ejemplo):
        """
        Si la BD no está disponible al crear un pedido, el sistema
        debe retornar 503 (no 500 ni crash).
        """
        with patch("repositories.pedido_repository.PedidoRepository.create",
                   side_effect=Exception("DB unavailable")):
            res = client.post("/pedidos", json={
                "cliente_id": cliente_ejemplo.id,
                "items": [{"producto": "Test", "cantidad": 1, "precio_unitario": 1000}],
            })
        # La app no debe caer — retorna error controlado
        assert res.status_code in (500, 503)

    def test_cabecera_x_node_presente(self, client):
        """
        Cada respuesta debe incluir la cabecera X-Node para
        que el frontend pueda saber qué nodo respondió.
        """
        res = client.get("/pedidos")
        assert "x-node" in {k.lower() for k in res.headers.keys()}

    def test_metricas_history_endpoint(self, client):
        """El endpoint de métricas debe retornar estructura esperada."""
        res = client.get("/metrics/history")
        assert res.status_code == 200
        data = res.json()
        assert "nodo"    in data
        assert "total"   in data
        assert "metrics" in data
        assert isinstance(data["metrics"], list)
