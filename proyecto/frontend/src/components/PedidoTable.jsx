import { useState, useMemo } from 'react';

const ESTADOS = {
  pendiente:  { color: '#F59F00', bg: '#FFF8E6', dot: '#F59F00', label: 'Pendiente' },
  en_proceso: { color: '#339AF0', bg: '#E7F5FF', dot: '#339AF0', label: 'En proceso' },
  enviado:    { color: '#F76707', bg: '#FFF4E6', dot: '#F76707', label: 'Enviado' },
  entregado:  { color: '#12B886', bg: '#E6FCF5', dot: '#12B886', label: 'Entregado' },
  cancelado:  { color: '#868E96', bg: '#F1F3F5', dot: '#868E96', label: 'Cancelado' },
};

function Badge({ estado }) {
  const s = ESTADOS[estado] || ESTADOS.pendiente;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      padding: '3px 10px', borderRadius: 99,
      background: s.bg, color: s.color,
      fontSize: 12, fontWeight: 600,
      border: `1px solid ${s.color}22`,
    }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: s.dot, flexShrink: 0 }} />
      {s.label}
    </span>
  );
}

function IconBtn({ children, onClick, title, danger }) {
  return (
    <button onClick={onClick} title={title} style={{
      width: 32, height: 32, borderRadius: 'var(--r-sm)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'transparent', color: danger ? 'var(--red)' : 'var(--text-3)',
      border: '1px solid transparent',
      transition: 'all .15s',
    }}
    onMouseEnter={e => {
      e.currentTarget.style.background = danger ? 'var(--red-light)' : 'var(--surface-2)';
      e.currentTarget.style.borderColor = danger ? 'var(--red)22' : 'var(--border)';
      e.currentTarget.style.color = danger ? 'var(--red)' : 'var(--text-2)';
    }}
    onMouseLeave={e => {
      e.currentTarget.style.background = 'transparent';
      e.currentTarget.style.borderColor = 'transparent';
      e.currentTarget.style.color = danger ? 'var(--red)' : 'var(--text-3)';
    }}>
      {children}
    </button>
  );
}

const PAGE_SIZE = 12;

export default function PedidoTable({ pedidos, loading, onSelect, onDelete }) {
  const [search, setSearch]   = useState('');
  const [estado, setEstado]   = useState('');
  const [page, setPage]       = useState(1);
  const [sort, setSort]       = useState({ key: 'created_at', dir: -1 });

  const filtered = useMemo(() => {
    let list = pedidos || [];
    if (estado) list = list.filter(p => p.estado === estado);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(p =>
        String(p.id).includes(q) ||
        (p.cliente_nombre || '').toLowerCase().includes(q) ||
        p.estado.includes(q)
      );
    }
    return [...list].sort((a, b) => {
      const av = a[sort.key], bv = b[sort.key];
      return av < bv ? sort.dir : av > bv ? -sort.dir : 0;
    });
  }, [pedidos, estado, search, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const thStyle = (key) => ({
    padding: '11px 16px', textAlign: 'left',
    fontSize: 11, fontWeight: 700, letterSpacing: '.05em',
    color: 'var(--text-3)', textTransform: 'uppercase',
    background: 'var(--surface-2)',
    borderBottom: '1px solid var(--border)',
    cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap',
    transition: 'color .15s',
  });

  const Th = ({ k, label }) => (
    <th style={thStyle(k)} onClick={() => { setSort(s => ({ key: k, dir: s.key === k ? -s.dir : -1 })); setPage(1); }}>
      {label}
      {sort.key === k && <span style={{ marginLeft: 4, opacity: .5 }}>{sort.dir === -1 ? '↓' : '↑'}</span>}
    </th>
  );

  return (
    <div style={{ background: 'var(--surface)', borderRadius: 'var(--r-lg)', border: '1px solid var(--border)', boxShadow: 'var(--sh-sm)', overflow: 'hidden' }}>

      {/* ── Toolbar ── */}
      <div style={{
        padding: '14px 16px', display: 'flex', gap: 10,
        borderBottom: '1px solid var(--border)', alignItems: 'center', flexWrap: 'wrap',
      }}>
        {/* Search */}
        <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
          <svg style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }}
            width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Buscar por ID, cliente…"
            style={{
              width: '100%', paddingLeft: 34, paddingRight: 12, height: 36,
              borderRadius: 'var(--r-sm)', border: '1px solid var(--border)',
              background: 'var(--surface-2)', color: 'var(--text-1)',
              fontSize: 13, outline: 'none', transition: 'border .15s',
            }}
            onFocus={e => e.target.style.borderColor = 'var(--accent)'}
            onBlur={e => e.target.style.borderColor = 'var(--border)'}
          />
        </div>

        {/* Filter */}
        <div style={{ position: 'relative' }}>
          <svg style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)', pointerEvents: 'none' }}
            width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
          </svg>
          <select value={estado} onChange={e => { setEstado(e.target.value); setPage(1); }}
            style={{
              paddingLeft: 28, paddingRight: 28, height: 36,
              borderRadius: 'var(--r-sm)', border: '1px solid var(--border)',
              background: 'var(--surface-2)', color: estado ? 'var(--text-1)' : 'var(--text-3)',
              fontSize: 13, outline: 'none', appearance: 'none', cursor: 'pointer',
            }}>
            <option value="">Todos los estados</option>
            {Object.entries(ESTADOS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </div>

        <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-3)', fontWeight: 500 }}>
          {filtered.length} resultado{filtered.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* ── Table ── */}
      {loading ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 48, color: 'var(--text-3)' }}>
          <div style={{ width: 18, height: 18, border: '2px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin .7s linear infinite' }} />
          Cargando pedidos…
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <Th k="id"          label="Recibo" />
                <Th k="created_at"  label="Fecha" />
                <Th k="cliente_nombre" label="Cliente" />
                <Th k="total"       label="Total" />
                <Th k="estado"      label="Estado" />
                <Th k="nodo_origen" label="Nodo" />
                <th style={{ ...thStyle(), cursor: 'default' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={7} style={{ padding: '48px 16px', textAlign: 'center', color: 'var(--text-3)' }}>
                  No hay pedidos que coincidan.
                </td></tr>
              ) : rows.map((p, i) => (
                <tr key={p.id}
                  style={{ borderBottom: '1px solid var(--border-light)', transition: 'background .1s', cursor: 'pointer' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--surface-2)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <td style={{ padding: '13px 16px' }}>
                    <span style={{ fontWeight: 700, color: 'var(--accent)', fontSize: 13 }}>#{String(p.id).padStart(4,'0')}</span>
                  </td>
                  <td style={{ padding: '13px 16px', color: 'var(--text-2)', fontSize: 12 }}>
                    {new Date(p.created_at).toLocaleDateString('es-CO', { day:'2-digit', month:'short', year:'numeric' })}
                    <div style={{ fontSize: 11, color: 'var(--text-3)' }}>
                      {new Date(p.created_at).toLocaleTimeString('es-CO', { hour:'2-digit', minute:'2-digit' })}
                    </div>
                  </td>
                  <td style={{ padding: '13px 16px' }}>
                    <div style={{ fontWeight: 600, color: 'var(--text-1)', fontSize: 13 }}>
                      {p.cliente_nombre || `Cliente #${p.cliente_id}`}
                    </div>
                  </td>
                  <td style={{ padding: '13px 16px' }}>
                    <span style={{ fontWeight: 700, color: 'var(--text-1)', fontSize: 13 }}>
                      ${Number(p.total).toLocaleString('es-CO')}
                    </span>
                  </td>
                  <td style={{ padding: '13px 16px' }}><Badge estado={p.estado} /></td>
                  <td style={{ padding: '13px 16px' }}>
                    {p.nodo_origen ? (
                      <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-3)',
                        background: 'var(--surface-2)', border: '1px solid var(--border)',
                        borderRadius: 4, padding: '2px 7px' }}>{p.nodo_origen}</span>
                    ) : <span style={{ color: 'var(--text-3)' }}>—</span>}
                  </td>
                  <td style={{ padding: '13px 16px' }}>
                    <div style={{ display: 'flex', gap: 2 }}>
                      <IconBtn onClick={() => onSelect(p)} title="Ver detalles">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                      </IconBtn>
                      <IconBtn onClick={() => onDelete(p.id)} title="Eliminar" danger>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                      </IconBtn>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Pagination ── */}
      {totalPages > 1 && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '12px 16px', borderTop: '1px solid var(--border)',
          background: 'var(--surface-2)',
        }}>
          <span style={{ fontSize: 12, color: 'var(--text-3)' }}>
            Página {page} de {totalPages}
          </span>
          <div style={{ display: 'flex', gap: 4 }}>
            {[...Array(totalPages)].map((_, i) => (
              <button key={i} onClick={() => setPage(i+1)} style={{
                width: 30, height: 30, borderRadius: 'var(--r-sm)',
                fontSize: 12, fontWeight: 600,
                background: page===i+1 ? 'var(--accent)' : 'transparent',
                color: page===i+1 ? '#fff' : 'var(--text-2)',
                border: page===i+1 ? 'none' : '1px solid var(--border)',
              }}>{i+1}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
