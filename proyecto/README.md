# 📦 Sistema Distribuido de Gestión de Pedidos

> **Arquitectura distribuida tolerante a fallos** · FastAPI · MySQL (XAMPP) · NGINX · React

---

## Tabla de Contenido

1. [Descripción](#descripción)
2. [Arquitectura](#arquitectura)
3. [Estructura del Proyecto](#estructura-del-proyecto)
4. [Opción A — Ejecución con XAMPP (local)](#opción-a--ejecución-con-xampp-local)
5. [Opción B — Ejecución con Docker Compose](#opción-b--ejecución-con-docker-compose)
6. [Pruebas Automatizadas](#pruebas-automatizadas)
7. [Simulación de Fallos](#simulación-de-fallos)
8. [Endpoints de la API](#endpoints-de-la-api)
9. [Mecanismos de Tolerancia a Fallos](#mecanismos-de-tolerancia-a-fallos)

---

## Descripción

Sistema web distribuido que gestiona pedidos de clientes manteniendo operación
continua ante la caída de uno o más nodos backend.

**Extensiones implementadas:**

- **Docker Compose** — simulación real de nodos distribuidos en contenedores aislados.
- **Panel de Monitoreo** — topología visual SVG, gráfica de latencia y log de eventos en tiempo real.

---

## Arquitectura

```
┌─────────────┐       ┌──────────────┐       ┌────────────┐
│   React     │──────▶│  NGINX LB    │──────▶│  Node 1    │
│  (Puerto    │       │  (Port 8080) │       │  FastAPI   │
│   3000)     │       │              │──────▶│  (Port     │
└─────────────┘       └──────────────┘       │  8001/8002)│
                                              └─────┬──────┘
                                                    │
                                              ┌─────▼──────┐
                                              │   MySQL    │
                                              │  (XAMPP    │
                                              │   3306)    │
                                              └────────────┘
```

| Componente     | Tecnología         | Puerto |
|----------------|--------------------|--------|
| Frontend       | React + Vite       | 3000   |
| Balanceador    | NGINX              | 8080   |
| Nodo Backend 1 | Python FastAPI     | 8001   |
| Nodo Backend 2 | Python FastAPI     | 8002   |
| Base de datos  | MySQL (XAMPP)      | 3306   |

---

## Estructura del Proyecto

```
sistema-pedidos-distribuido/
├── backend/                  # Nodos FastAPI (compartidos)
│   ├── main.py               # App factory + middleware
│   ├── config.py             # Settings (env vars)
│   ├── database.py           # Pool, retry, maestro/esclavo
│   ├── models.py             # ORM SQLAlchemy
│   ├── schemas.py            # Pydantic + máquina de estados
│   ├── routers/
│   │   ├── pedidos.py        # CRUD pedidos y clientes
│   │   └── health.py         # /health /status /metrics
│   ├── services/
│   │   └── pedido_service.py # Lógica de negocio
│   └── repositories/
│       └── pedido_repository.py
├── frontend/                 # React + Vite
│   └── src/
│       ├── hooks/useApi.js         # Hook con reintentos
│       ├── services/api.js         # URLs centralizadas
│       └── components/
│           ├── NodeStatusBar.jsx   # Estado nodos (polling)
│           ├── PedidoTable.jsx     # Tabla + filtros
│           ├── PedidoForm.jsx      # Modal crear/editar
│           └── MonitoringDashboard.jsx
├── nginx/
│   └── nginx.conf            # Round-robin + health-check
├── database/
│   ├── init.sql              # Esquema
│   └── seed.sql              # Datos de prueba
├── tests/                    # pytest
├── docker-compose.yml
├── simulate_failure.py       # Script de prueba de fallo
└── README.md
```

---

## Opción A — Ejecución con XAMPP (local)
### 1. Base de datos

1. Abrir **XAMPP Control Panel** e iniciar **Apache** y **MySQL**.
2. Abrir `http://localhost/phpmyadmin`.
3. Importar `database/init.sql` (crea la BD y las tablas).
4. Importar `database/seed.sql` (datos de prueba).

### 2. Nodo Backend 1

```bash
cd backend

# Crear entorno virtual
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # Linux/macOS

pip install -r requirements.txt

# Copiar y ajustar variables de entorno
copy .env.example .env       # Windows
# cp .env.example .env       # Linux/macOS

# Arrancar nodo 1
set NODE_NAME=node1          # Windows
set NODE_PORT=8001
python main.py
```

### 3. Nodo Backend 2 (nueva terminal)

```bash
cd backend
venv\Scripts\activate

$env:NODE_NAME="node2"
$env:NODE_PORT="8002"
python main.py
```

### 4. NGINX (balanceador)

Instalar NGINX para Windows desde https://nginx.org/en/download.html

```bash
# Copiar la configuración
copy nginx\nginx.conf C:\nginx\conf\nginx.conf

# Iniciar
cd C:\nginx
start nginx

# Detener
nginx -s stop
```

### 5. Frontend

```bash
cd frontend
npm install
npm run dev
# Abre http://localhost:3000
```

---

## Opción B — Ejecución con Docker Compose

> Requiere Docker Desktop instalado.

```bash
# Clonar / descomprimir el proyecto y entrar a la carpeta raíz
cd sistema-pedidos-distribuido

# Copiar variables de entorno
copy .env.example .env

# Construir e iniciar todos los servicios
docker compose up --build

# Acceso:
#   Frontend  →  http://localhost:3000
#   API (LB)  →  http://localhost:8080
#   Node 1    →  http://localhost:8001/docs
#   Node 2    →  http://localhost:8002/docs

# Detener y limpiar
docker compose down
docker compose down -v   # también elimina datos MySQL
```

---

## Pruebas Automatizadas

```bash
cd backend
pip install -r requirements.txt

# Ejecutar todas las pruebas
pytest ../tests/ -v

# Con reporte de cobertura
pytest ../tests/ -v --tb=short
```

Las pruebas usan SQLite en memoria — no requieren MySQL ni Docker.

---

## Simulación de Fallos

Con Docker Compose corriendo:

```bash
# Pausar nodo 1 y medir disponibilidad (10 requests, 15s de pausa)
python simulate_failure.py --service node1 --requests 10 --pause 15

# Pausar nodo 2 con más carga
python simulate_failure.py --service node2 --requests 20 --pause 20
```

El reporte JSON se guarda en `./reports/failure_<nodo>_<timestamp>.json`.

---

## Endpoints de la API

| Método   | Ruta                        | Descripción                         |
|----------|-----------------------------|-------------------------------------|
| GET      | /pedidos                    | Listar (filtro: ?estado=pendiente)  |
| POST     | /pedidos                    | Crear pedido con items              |
| GET      | /pedidos/{id}               | Detalle completo                    |
| PATCH    | /pedidos/{id}               | Actualizar notas                    |
| PATCH    | /pedidos/{id}/estado        | Cambiar estado (máquina de estados) |
| DELETE   | /pedidos/{id}               | Eliminar                            |
| GET      | /pedidos/{id}/historial     | Historial de estados                |
| GET      | /clientes                   | Listar clientes                     |
| POST     | /clientes                   | Crear cliente                       |
| GET      | /health                     | Health-check (para NGINX)           |
| GET      | /status                     | Métricas del nodo (para panel)      |
| GET      | /metrics/history            | Historial de latencias              |

Documentación interactiva: `http://localhost:8001/docs` y `http://localhost:8002/docs`

---

## Mecanismos de Tolerancia a Fallos

| Mecanismo | Implementación |
|-----------|----------------|
| **Balanceo de carga** | NGINX round-robin con `max_fails=3` y `fail_timeout=10s` |
| **Health-check activo** | `proxy_next_upstream` redirige al otro nodo ante 502/503 |
| **Retry con backoff** | `@with_db_retry` en el repositorio: 5 intentos, espera exponencial |
| **Pool de conexiones** | SQLAlchemy `pool_pre_ping=True` descarta conexiones muertas |
| **Maestro/Esclavo** | Escrituras al maestro, lecturas al esclavo con fallback automático |
| **Degradación elegante** | Frontend detecta nodo caído y muestra estado en NodeStatusBar |
| **Docker isolation** | Cada nodo en contenedor propio — fallo de uno no afecta al otro |
