import { useState, useEffect, useCallback, useRef } from 'react';
import { NODOS } from '../services/api.js';

const POLL_MS = 10_000;

const STATUS = {
  online:   { color: '#12B886', bg: '#E6FCF5', label: 'Online' },
  degradado:{ color: '#F59F00', bg: '#FFF8E6', label: 'Degradado' },
  offline:  { color: '#FA5252', bg: '#FFF5F5', label: 'Offline' },
  checking: { color: '#339AF0', bg: '#E7F5FF', label: 'Verificando' },
};

export default function NodeStatusBar({ onToast }) {
  const [nodes, setNodes]  = useState(NODOS.map(n => ({ ...n, status: 'checking', lat: null, data: null })));
  const prevRef = useRef({});

  const poll = useCallback(async () => {
    const results = await Promise.all(NODOS.map(async n => {
      const t0 = Date.now();
      try {
        const res  = await fetch(`${n.url}/status`, { signal: AbortSignal.timeout(4000) });
        const data = await res.json();
        return { status: data.estado || 'online', lat: Date.now() - t0, data };
      } catch { return { status: 'offline', lat: null, data: null }; }
    }));

    setNodes(prev => prev.map((n, i) => {
      const s = results[i].status;
      const p = prevRef.current[n.nombre];
      if (p && p !== s) {
        if (s === 'offline') onToast?.(`${n.nombre} pasó a offline`, 'error');
        else if (p === 'offline') onToast?.(`${n.nombre} se recuperó`, 'success');
      }
      prevRef.current[n.nombre] = s;
      return { ...n, ...results[i] };
    }));
  }, [onToast]);

  useEffect(() => { poll(); const id = setInterval(poll, POLL_MS); return () => clearInterval(id); }, [poll]);

  return (
    <div style={{
      height: 'var(--statusbar-h)',
      background: 'var(--surface)',
      borderBottom: '1px solid var(--border)',
      display: 'flex', alignItems: 'center',
      padding: '0 28px', gap: 20,
    }}>
      <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.06em',
        color: 'var(--text-3)', textTransform: 'uppercase' }}>Nodos</span>

      {nodes.map(n => {
        const s = STATUS[n.status || 'checking'];
        return (
          <div key={n.nombre} style={{
            display: 'flex', alignItems: 'center', gap: 7,
            background: s.bg, borderRadius: 99,
            padding: '4px 12px 4px 9px',
            border: `1px solid ${s.color}28`,
          }}>
            <span style={{
              width: 7, height: 7, borderRadius: '50%',
              background: s.color, flexShrink: 0,
              boxShadow: n.status === 'online' ? `0 0 0 2px ${s.color}30` : 'none',
            }} />
            <span style={{ fontSize: 12, fontWeight: 600, color: s.color }}>{n.nombre}</span>
            <span style={{ fontSize: 11, color: s.color, opacity: .7 }}>{s.label}</span>
            {n.lat != null && (
              <span style={{
                fontSize: 10, color: s.color, opacity: .6,
                background: `${s.color}18`, borderRadius: 4, padding: '1px 5px',
              }}>{n.lat}ms</span>
            )}
          </div>
        );
      })}

      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{
          width: 7, height: 7, borderRadius: '50%',
          background: nodes.every(n => n.status === 'online') ? '#12B886' : '#F59F00',
        }} />
        <span style={{ fontSize: 11, color: 'var(--text-3)' }}>
          {nodes.filter(n => n.status === 'online').length}/{nodes.length} activos
        </span>
      </div>
    </div>
  );
}
