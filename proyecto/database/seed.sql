-- ============================================================
--  Datos de prueba  ·  Sistema de Gestión de Pedidos
-- ============================================================
USE pedidos_db;

INSERT IGNORE INTO clientes (nombre, email, telefono) VALUES
    ('Ana Torres',    'ana.torres@correo.com',  '3001234567'),
    ('Carlos Ruiz',   'carlos.ruiz@correo.com', '3009876543'),
    ('Marta López',   'marta.lopez@correo.com', '3015551234'),
    ('Juan Herrera',  'juan.herrera@correo.com','3023334455'),
    ('Sofia Vargas',  'sofia.vargas@correo.com','3044445566');

-- Pedidos en distintos estados para demo
INSERT IGNORE INTO pedidos (cliente_id, estado, total, nodo_origen, notas) VALUES
    (1, 'pendiente',   125000.00, 'node1', 'Entrega urgente'),
    (2, 'en_proceso',  89500.50,  'node2', NULL),
    (3, 'enviado',     234000.00, 'node1', 'Fragil - manejar con cuidado'),
    (4, 'entregado',   45000.00,  'node2', NULL),
    (5, 'cancelado',   15000.00,  'node1', 'Cliente solicitó cancelación'),
    (1, 'pendiente',   320000.00, 'node2', NULL);

-- Items para los pedidos anteriores
INSERT IGNORE INTO items_pedido (pedido_id, producto, cantidad, precio_unitario) VALUES
    (1, 'Laptop Lenovo IdeaPad',    1, 125000.00),
    (2, 'Mouse Inalámbrico',        2,  25000.25),
    (2, 'Teclado USB',              1,  39500.00),
    (3, 'Monitor 24 pulgadas',      1, 198000.00),
    (3, 'Cable HDMI 2m',            2,  18000.00),
    (4, 'Audifonos Bluetooth',      1,  45000.00),
    (5, 'Webcam HD',                1,  15000.00),
    (6, 'Impresora Multifuncional', 1, 320000.00);

-- Historial de ejemplo
INSERT IGNORE INTO historial_estados (pedido_id, estado_anterior, estado_nuevo, nodo) VALUES
    (2, 'pendiente',  'en_proceso', 'node2'),
    (3, 'pendiente',  'en_proceso', 'node1'),
    (3, 'en_proceso', 'enviado',    'node1'),
    (4, 'pendiente',  'en_proceso', 'node2'),
    (4, 'en_proceso', 'enviado',    'node2'),
    (4, 'enviado',    'entregado',  'node1'),
    (5, 'pendiente',  'cancelado',  'node1');
