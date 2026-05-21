-- ============================================================
--  Sistema Distribuido de Gestión de Pedidos
--  Esquema de base de datos  ·  compatible MySQL 5.7+ / MariaDB
--  Entorno: XAMPP (puerto 3306)
-- ============================================================

CREATE DATABASE IF NOT EXISTS pedidos_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE pedidos_db;

-- ──────────────────────────────────────────────────────────────
--  CLIENTES
-- ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS clientes (
    id         INT          AUTO_INCREMENT PRIMARY KEY,
    nombre     VARCHAR(100) NOT NULL,
    email      VARCHAR(150) NOT NULL,
    telefono   VARCHAR(20),
    created_at TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────────
--  PEDIDOS
--  nodo_origen: identifica qué instancia backend creó el pedido
-- ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS pedidos (
    id          INT          AUTO_INCREMENT PRIMARY KEY,
    cliente_id  INT          NOT NULL,
    estado      ENUM('pendiente','en_proceso','enviado','entregado','cancelado')
                             NOT NULL DEFAULT 'pendiente',
    total       DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    nodo_origen VARCHAR(20),
    notas       TEXT,
    created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_pedido_cliente FOREIGN KEY (cliente_id)
        REFERENCES clientes(id) ON DELETE CASCADE,
    INDEX idx_estado    (estado),
    INDEX idx_cliente   (cliente_id),
    INDEX idx_created   (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────────
--  ITEMS DE PEDIDO
-- ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS items_pedido (
    id              INT           AUTO_INCREMENT PRIMARY KEY,
    pedido_id       INT           NOT NULL,
    producto        VARCHAR(200)  NOT NULL,
    cantidad        INT           NOT NULL DEFAULT 1,
    precio_unitario DECIMAL(10,2) NOT NULL,
    CONSTRAINT fk_item_pedido FOREIGN KEY (pedido_id)
        REFERENCES pedidos(id) ON DELETE CASCADE,
    INDEX idx_pedido_items (pedido_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────────
--  HISTORIAL DE ESTADOS  (auditoría de transiciones)
-- ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS historial_estados (
    id               INT AUTO_INCREMENT PRIMARY KEY,
    pedido_id        INT NOT NULL,
    estado_anterior  ENUM('pendiente','en_proceso','enviado','entregado','cancelado'),
    estado_nuevo     ENUM('pendiente','en_proceso','enviado','entregado','cancelado') NOT NULL,
    nodo             VARCHAR(20),
    changed_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_historial_pedido FOREIGN KEY (pedido_id)
        REFERENCES pedidos(id) ON DELETE CASCADE,
    INDEX idx_pedido_historial (pedido_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────────
--  Vista útil: pedidos con nombre de cliente
-- ──────────────────────────────────────────────────────────────
CREATE OR REPLACE VIEW v_pedidos_detalle AS
SELECT
    p.id,
    p.estado,
    p.total,
    p.nodo_origen,
    p.notas,
    p.created_at,
    p.updated_at,
    c.id   AS cliente_id,
    c.nombre AS cliente_nombre,
    c.email  AS cliente_email
FROM pedidos p
JOIN clientes c ON c.id = p.cliente_id;
