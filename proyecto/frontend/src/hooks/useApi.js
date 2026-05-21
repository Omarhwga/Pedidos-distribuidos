/**
 * hooks/useApi.js
 * Hook genérico para peticiones al backend distribuido.
 *
 * Características:
 *  - Reintentos automáticos con delay incremental (errores de red).
 *  - Distinción entre error de red (nodo caído) y error de negocio (4xx).
 *  - Caché de respuestas GET (TTL 30 s) para evitar peticiones redundantes.
 *  - Estado granular: idle | loading | retrying | success | error.
 */
import { useState, useCallback, useRef } from 'react';

const MAX_RETRIES  = 3;
const RETRY_DELAYS = [500, 1000, 2000]; // ms — backoff incremental
const CACHE_TTL    = 30_000;            // 30 segundos

// Caché en memoria compartida por todas las instancias del hook
const _cache = new Map();

function isCacheValid(entry) {
  return entry && Date.now() - entry.timestamp < CACHE_TTL;
}

/**
 * @param {string} [cacheKey]  Si se provee, las respuestas GET se cachean con esta clave.
 */
export function useApi(cacheKey) {
  const [state, setState] = useState({
    data:    null,
    error:   null,
    status:  'idle',      // idle | loading | retrying | success | error
    attempt: 0,
    nodeResponded: null,
  });

  const abortRef = useRef(null);

  const request = useCallback(async (url, options = {}) => {
    // Cancelar petición anterior si aún está pendiente
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const method = (options.method || 'GET').toUpperCase();
    const isGet  = method === 'GET';

    // Servir desde caché si aplica
    if (isGet && cacheKey) {
      const cached = _cache.get(cacheKey);
      if (isCacheValid(cached)) {
        setState({ data: cached.data, error: null, status: 'success', attempt: 0, nodeResponded: null });
        return cached.data;
      }
    }

    setState(s => ({ ...s, status: 'loading', error: null, attempt: 0 }));

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const res = await fetch(url, {
          ...options,
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
          },
        });

        const nodeResponded = res.headers.get('X-Node') || null;

        // Error de negocio (4xx): no reintentamos
        if (res.status >= 400 && res.status < 500) {
          const payload = await res.json().catch(() => ({ detail: res.statusText }));
          const errMsg  = payload.detail?.mensaje || payload.detail || JSON.stringify(payload.detail);
          setState({ data: null, error: errMsg, status: 'error', attempt, nodeResponded });
          return null;
        }

        // Error de servidor (5xx): reintentamos
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = res.status === 204 ? null : await res.json();

        if (isGet && cacheKey) {
          _cache.set(cacheKey, { data, timestamp: Date.now() });
        }

        setState({ data, error: null, status: 'success', attempt, nodeResponded });
        return data;

      } catch (err) {
        if (err.name === 'AbortError') return null;

        const isLastAttempt = attempt === MAX_RETRIES;
        if (isLastAttempt) {
          setState({
            data: null,
            error: `Nodo no disponible tras ${MAX_RETRIES} intentos. Verifica el balanceador de carga.`,
            status: 'error',
            attempt,
            nodeResponded: null,
          });
          return null;
        }

        // Esperar antes de reintentar
        setState(s => ({ ...s, status: 'retrying', attempt, error: null }));
        await new Promise(r => setTimeout(r, RETRY_DELAYS[attempt - 1]));
      }
    }
  }, [cacheKey]);

  const invalidateCache = useCallback(() => {
    if (cacheKey) _cache.delete(cacheKey);
  }, [cacheKey]);

  return { ...state, request, invalidateCache };
}

export function invalidateAll() {
  _cache.clear();
}
