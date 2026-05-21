/**
 * services/api.js
 * Capa de comunicación con los nodos backend.
 * BASE_URL apunta al balanceador NGINX; en dev usa el proxy de Vite.
 */

export const BASE_URL   = import.meta.env.VITE_API_URL   || 'http://localhost:8080';
export const NODE1_URL  = import.meta.env.VITE_NODE1_URL || 'http://localhost:8001';
export const NODE2_URL  = import.meta.env.VITE_NODE2_URL || 'http://localhost:8002';

// ─── Pedidos ──────────────────────────────────────────────────────────────────
export const pedidosApi = {
  listar:  (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return `${BASE_URL}/pedidos${qs ? '?' + qs : ''}`;
  },
  obtener: (id)          => `${BASE_URL}/pedidos/${id}`,
  crear:                   `${BASE_URL}/pedidos`,
  actualizar: (id)       => `${BASE_URL}/pedidos/${id}`,
  estado:     (id)       => `${BASE_URL}/pedidos/${id}/estado`,
  eliminar:   (id)       => `${BASE_URL}/pedidos/${id}`,
  historial:  (id)       => `${BASE_URL}/pedidos/${id}/historial`,
};

// ─── Clientes ─────────────────────────────────────────────────────────────────
export const clientesApi = {
  listar: `${BASE_URL}/clientes`,
  crear:  `${BASE_URL}/clientes`,
};

// ─── Nodos (para el panel de monitoreo) ───────────────────────────────────────
export const NODOS = [
  { nombre: 'Node 1', url: NODE1_URL },
  { nombre: 'Node 2', url: NODE2_URL },
];
