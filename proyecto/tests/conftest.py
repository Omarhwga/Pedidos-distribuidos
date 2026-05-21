"""
tests/conftest.py
Fixtures compartidas para todas las pruebas.
Crea una BD SQLite en memoria para no depender de MySQL durante CI.
"""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from unittest.mock import patch

# Parchear config ANTES de importar main
import os
os.environ.setdefault("NODE_NAME", "test_node")
os.environ.setdefault("NODE_PORT", "9999")
os.environ.setdefault("DB_MASTER_HOST", "localhost")
os.environ.setdefault("DB_SLAVE_ENABLED", "false")

# SQLite en memoria — sin MySQL real
TEST_DB_URL = "sqlite:///:memory:"

from database import Base, get_master_db, get_read_db
import main as app_module


@pytest.fixture(scope="session")
def db_engine():
    engine = create_engine(
        TEST_DB_URL,
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(bind=engine)
    yield engine
    engine.dispose()


@pytest.fixture(scope="function")
def db_session(db_engine):
    """Sesión de BD con rollback automático al final de cada test."""
    connection = db_engine.connect()
    transaction = connection.begin()
    Session = sessionmaker(bind=connection)
    session = Session()
    yield session
    session.close()
    transaction.rollback()
    connection.close()


@pytest.fixture(scope="function")
def client(db_session):
    """Cliente HTTP de prueba con la BD en memoria inyectada."""
    def override_master(): yield db_session
    def override_read():   yield db_session

    app_module.app.dependency_overrides[get_master_db] = override_master
    app_module.app.dependency_overrides[get_read_db]   = override_read

    with TestClient(app_module.app) as c:
        yield c

    app_module.app.dependency_overrides.clear()


@pytest.fixture
def cliente_ejemplo(db_session):
    """Crea un cliente de prueba en la BD."""
    from models import Cliente
    c = Cliente(nombre="Test User", email="test@test.com", telefono="3000000000")
    db_session.add(c)
    db_session.commit()
    db_session.refresh(c)
    return c


@pytest.fixture
def pedido_pendiente(client, cliente_ejemplo):
    """Crea un pedido en estado 'pendiente' via API."""
    res = client.post("/pedidos", json={
        "cliente_id": cliente_ejemplo.id,
        "notas": "Pedido de prueba",
        "items": [{"producto": "Laptop", "cantidad": 1, "precio_unitario": 150000}],
    })
    assert res.status_code == 201
    return res.json()
