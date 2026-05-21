import { useState, useEffect } from 'react';
import { useApi } from '../hooks/useApi.js';
import { pedidosApi, clientesApi } from '../services/api.js';

const TRANSICIONES = {
  pendiente:  ['en_proceso','cancelado'],
  en_proceso: ['enviado','cancelado'],
  enviado:    ['entregado'],
  entregado:  [],
  cancelado:  [],
};
const ESTADO_LABELS = {
  pendiente:'Pendiente', en_proceso:'En proceso',
  enviado:'Enviado', entregado:'Entregado', cancelado:'Cancelado',
};
const ESTADO_COLORS = {
  pendiente:'#F59F00', en_proceso:'#339AF0',
  enviado:'#F76707', entregado:'#12B886', cancelado:'#868E96',
};

const C = {
  surface:'#FFFFFF', surface2:'#F8F9FC', border:'#E3E8F0',
  borderL:'#EEF1F7', text1:'#0D1424', text2:'#4B5675', text3:'#9AA3B8',
  accent:'#3B5BDB', accentBg:'#EEF2FF',
  green:'#12B886', greenBg:'#EBFBF3',
  red:'#FA5252', redBg:'#FEF0EE',
};

/* ── Shared micro-components ──────────────────────────────── */
function Label({ children }) {
  return (
    <label style={{
      display:'block', fontSize:11, fontWeight:700,
      letterSpacing:'.05em', color: C.text3,
      textTransform:'uppercase', marginBottom:5,
    }}>{children}</label>
  );
}

function Field({ label, children }) {
  return (
    <div style={{ display:'flex', flexDirection:'column' }}>
      {label && <Label>{label}</Label>}
      {children}
    </div>
  );
}

const inputStyle = {
  width:'100%', height:38, padding:'0 12px',
  borderRadius:7, border:`1px solid ${C.border}`,
  background: C.surface, color: C.text1,
  fontSize:13, outline:'none', transition:'border .15s',
};

function Input(props) {
  return (
    <input style={inputStyle}
      onFocus={e => e.target.style.borderColor = C.accent}
      onBlur={e  => e.target.style.borderColor = C.border}
      {...props}
    />
  );
}

function Select({ children, ...props }) {
  return (
    <select style={{ ...inputStyle, cursor:'pointer' }}
      onFocus={e => e.target.style.borderColor = C.accent}
      onBlur={e  => e.target.style.borderColor = C.border}
      {...props}>{children}</select>
  );
}

/* ── Toggle: existing / new client ───────────────────────── */
function ClienteToggle({ value, onChange }) {
  return (
    <div style={{
      display:'inline-flex', borderRadius:8,
      border:`1px solid ${C.border}`, overflow:'hidden',
      background: C.surface2,
    }}>
      {[
        { v:'existing', label:'Cliente existente' },
        { v:'new',      label:'+ Nuevo cliente'   },
      ].map(opt => (
        <button key={opt.v} onClick={() => onChange(opt.v)} style={{
          padding:'6px 14px', fontSize:12, fontWeight:700,
          border:'none', cursor:'pointer', transition:'all .15s',
          background: value === opt.v ? C.accent : 'transparent',
          color:      value === opt.v ? '#fff'    : C.text2,
          borderRadius: 0,
        }}>{opt.label}</button>
      ))}
    </div>
  );
}

/* ── Main component ───────────────────────────────────────── */
export default function PedidoForm({ pedidoId, onClose, onSaved }) {
  const isNew = !pedidoId;

  /* ── Form state ── */
  const [clienteMode, setClienteMode] = useState('existing');
  const [clientes,    setClientes]    = useState([]);
  const [clienteId,   setClienteId]   = useState('');

  /* Nuevo cliente */
  const [ncNombre,    setNcNombre]    = useState('');
  const [ncEmail,     setNcEmail]     = useState('');
  const [ncTelefono,  setNcTelefono]  = useState('');

  /* Pedido */
  const [notas,       setNotas]       = useState('');
  const [items,       setItems]       = useState([{ producto:'', cantidad:1, precio_unitario:'' }]);

  /* Detalle */
  const [pedido,      setPedido]      = useState(null);
  const [nuevoEstado, setNuevoEstado] = useState('');

  /* UI */
  const [saving,  setSaving]  = useState(false);
  const [error,   setError]   = useState('');

  const { request:fetchClientes } = useApi();
  const { request:fetchPedido   } = useApi();
  const { request:doSave        } = useApi();

  useEffect(() => {
    fetchClientes(clientesApi.listar).then(d => d && setClientes(d));
    if (!isNew) fetchPedido(pedidosApi.obtener(pedidoId)).then(d => {
      if (d) { setPedido(d); setNotas(d.notas || ''); }
    });
  }, [pedidoId]);

  /* ── Items helpers ── */
  const total = items.reduce((a, it) =>
    a + (Number(it.cantidad) || 0) * (Number(it.precio_unitario) || 0), 0);
  const updateItem = (i, k, v) => { const c = [...items]; c[i] = { ...c[i], [k]: v }; setItems(c); };
  const addItem    = () => setItems([...items, { producto:'', cantidad:1, precio_unitario:'' }]);
  const removeItem = i  => setItems(items.filter((_, j) => j !== i));

  /* ── Validación de nuevo cliente ── */
  const validateNewCliente = () => {
    if (!ncNombre.trim())  return 'El nombre del cliente es obligatorio.';
    if (!ncEmail.trim())   return 'El correo electrónico es obligatorio.';
    if (!/\S+@\S+\.\S+/.test(ncEmail)) return 'El correo no tiene un formato válido.';
    return null;
  };

  /* ── Crear pedido (con o sin cliente nuevo) ── */
  const handleCrear = async () => {
    setError('');

    /* Validar ítems */
    if (items.some(it => !it.producto || !it.precio_unitario))
      return setError('Completa todos los ítems del pedido.');

    let resolvedClienteId = clienteId;

    /* Si es cliente nuevo: crearlo primero */
    if (clienteMode === 'new') {
      const valErr = validateNewCliente();
      if (valErr) return setError(valErr);

      setSaving(true);
      const nuevoCliente = await doSave(clientesApi.crear, {
        method: 'POST',
        body: JSON.stringify({
          nombre:   ncNombre.trim(),
          email:    ncEmail.trim().toLowerCase(),
          telefono: ncTelefono.trim() || null,
        }),
      });
      if (!nuevoCliente) { setSaving(false); return; } /* error ya manejado por useApi */
      resolvedClienteId = nuevoCliente.id;
    } else {
      if (!resolvedClienteId) return setError('Selecciona un cliente.');
    }

    /* Crear el pedido */
    setSaving(true);
    const res = await doSave(pedidosApi.crear, {
      method: 'POST',
      body: JSON.stringify({
        cliente_id: Number(resolvedClienteId),
        notas:      notas || null,
        items: items.map(it => ({
          producto:        it.producto,
          cantidad:        Number(it.cantidad),
          precio_unitario: Number(it.precio_unitario),
        })),
      }),
    });
    setSaving(false);
    if (res) onSaved();
  };

  /* ── Cambiar estado ── */
  const handleEstado = async () => {
    if (!nuevoEstado) return;
    setSaving(true); setError('');
    const res = await doSave(pedidosApi.estado(pedidoId), {
      method: 'PATCH',
      body: JSON.stringify({ estado_nuevo: nuevoEstado }),
    });
    setSaving(false);
    if (res) onSaved();
  };

  /* ── Layout helpers ── */
  const overlay = {
    position:'fixed', inset:0,
    background:'rgba(13,20,36,.45)',
    display:'flex', alignItems:'center', justifyContent:'center',
    zIndex:1000, backdropFilter:'blur(4px)',
  };
  const modal = {
    background: C.surface,
    borderRadius:18,
    border:`1px solid ${C.border}`,
    boxShadow:'0 24px 64px rgba(13,20,36,.14), 0 8px 20px rgba(13,20,36,.08)',
    width:'100%', maxWidth:580, maxHeight:'92vh', overflowY:'auto',
    padding:28,
    animation:'slideUp .24s cubic-bezier(.16,1,.3,1) both',
  };

  /* ─────────────────────────────────────────────────────────── */
  return (
    <div style={overlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={modal}>

        {/* Header */}
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:22 }}>
          <div>
            <h2 style={{ fontSize:18, fontWeight:800, color: C.text1, marginBottom:2 }}>
              {isNew ? 'Nuevo pedido' : `Pedido #${String(pedidoId).padStart(4,'0')}`}
            </h2>
            <p style={{ fontSize:12, color: C.text3 }}>
              {isNew ? 'Registra un pedido para un cliente nuevo o existente.' : 'Detalle y gestión del pedido.'}
            </p>
          </div>
          <button onClick={onClose} style={{
            width:32, height:32, borderRadius:7,
            background: C.surface2, border:`1px solid ${C.border}`,
            color: C.text3, display:'flex', alignItems:'center', justifyContent:'center',
            fontSize:18, lineHeight:1,
          }}>×</button>
        </div>

        {/* Error */}
        {error && (
          <div style={{
            display:'flex', alignItems:'center', gap:8, marginBottom:18,
            background: C.redBg, border:`1px solid ${C.red}30`,
            color: C.red, borderRadius:8, padding:'10px 14px', fontSize:13,
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            {error}
          </div>
        )}

        {/* ══════════════ FORMULARIO CREACIÓN ══════════════ */}
        {isNew && (
          <div style={{ display:'flex', flexDirection:'column', gap:18 }}>

            {/* Toggle modo cliente */}
            <Field label="Cliente">
              <ClienteToggle value={clienteMode} onChange={m => { setClienteMode(m); setError(''); }} />
            </Field>

            {/* ── Cliente existente ── */}
            {clienteMode === 'existing' && (
              <Select value={clienteId} onChange={e => setClienteId(e.target.value)}>
                <option value="">— Selecciona un cliente —</option>
                {clientes.map(c => (
                  <option key={c.id} value={c.id}>{c.nombre} · {c.email}</option>
                ))}
              </Select>
            )}

            {/* ── Cliente nuevo ── */}
            {clienteMode === 'new' && (
              <div style={{
                background: C.accentBg,
                border:`1px solid ${C.accent}25`,
                borderRadius:10, padding:'16px 16px 12px',
                display:'flex', flexDirection:'column', gap:12,
              }}>
                <div style={{ fontSize:11, fontWeight:700, color: C.accent, letterSpacing:'.06em', textTransform:'uppercase', marginBottom:2 }}>
                  Datos del nuevo cliente
                </div>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
                  <Field label="Nombre *">
                    <Input
                      placeholder="Ej. María García"
                      value={ncNombre}
                      onChange={e => setNcNombre(e.target.value)}
                    />
                  </Field>
                  <Field label="Teléfono">
                    <Input
                      placeholder="Ej. 3001234567"
                      value={ncTelefono}
                      onChange={e => setNcTelefono(e.target.value)}
                    />
                  </Field>
                </div>
                <Field label="Correo electrónico *">
                  <Input
                    type="email"
                    placeholder="correo@ejemplo.com"
                    value={ncEmail}
                    onChange={e => setNcEmail(e.target.value)}
                  />
                </Field>
              </div>
            )}

            {/* Separador */}
            <div style={{ height:1, background: C.border }} />

            {/* Notas */}
            <Field label="Notas del pedido">
              <textarea
                value={notas}
                onChange={e => setNotas(e.target.value)}
                rows={2}
                placeholder="Instrucciones especiales de entrega…"
                style={{
                  ...inputStyle, height:'auto', padding:'9px 12px', resize:'vertical',
                }}
                onFocus={e => e.target.style.borderColor = C.accent}
                onBlur={e  => e.target.style.borderColor = C.border}
              />
            </Field>

            {/* Ítems */}
            <Field label="Ítems del pedido">
              <div style={{ display:'flex', flexDirection:'column', gap:7 }}>
                {items.map((it, i) => (
                  <div key={i} style={{
                    display:'grid',
                    gridTemplateColumns: items.length > 1 ? '1fr 72px 110px 28px' : '1fr 72px 110px',
                    gap:6, alignItems:'center',
                  }}>
                    <Input
                      placeholder="Nombre del producto"
                      value={it.producto}
                      onChange={e => updateItem(i, 'producto', e.target.value)}
                    />
                    <Input
                      type="number" placeholder="Cant." min={1}
                      value={it.cantidad}
                      onChange={e => updateItem(i, 'cantidad', e.target.value)}
                    />
                    <Input
                      type="number" placeholder="Precio" min={0}
                      value={it.precio_unitario}
                      onChange={e => updateItem(i, 'precio_unitario', e.target.value)}
                    />
                    {items.length > 1 && (
                      <button onClick={() => removeItem(i)} style={{
                        width:28, height:28, borderRadius:6,
                        background: C.redBg, color: C.red,
                        border:`1px solid ${C.red}25`,
                        display:'flex', alignItems:'center', justifyContent:'center', fontSize:16,
                      }}>×</button>
                    )}
                  </div>
                ))}
                <button onClick={addItem} style={{
                  height:34, borderRadius:7, fontSize:12, fontWeight:600,
                  border:`1.5px dashed ${C.border}`, color: C.text3,
                  background:'transparent', transition:'all .15s',
                }}
                onMouseEnter={e => { e.target.style.borderColor=C.accent; e.target.style.color=C.accent; }}
                onMouseLeave={e => { e.target.style.borderColor=C.border; e.target.style.color=C.text3; }}>
                  + Agregar ítem
                </button>
              </div>
            </Field>

            {/* Total */}
            <div style={{
              display:'flex', justifyContent:'space-between', alignItems:'center',
              padding:'13px 16px', background: C.accentBg,
              borderRadius:10, border:`1px solid ${C.accent}20`,
            }}>
              <span style={{ fontSize:13, fontWeight:600, color: C.accent }}>Total del pedido</span>
              <span style={{ fontSize:20, fontWeight:800, color: C.accent }}>
                ${total.toLocaleString('es-CO')}
              </span>
            </div>

            {/* Submit */}
            <button onClick={handleCrear} disabled={saving} style={{
              height:42, borderRadius:9, fontWeight:700, fontSize:14,
              background: C.accent, color:'#fff', border:'none',
              boxShadow:`0 4px 14px ${C.accent}40`,
            }}>
              {saving
                ? (clienteMode === 'new' ? 'Creando cliente y pedido…' : 'Guardando…')
                : (clienteMode === 'new' ? 'Crear cliente y pedido' : 'Crear pedido')}
            </button>
          </div>
        )}

        {/* ══════════════ VISTA DETALLE ══════════════ */}
        {!isNew && (
          pedido ? (
            <div style={{ display:'flex', flexDirection:'column', gap:18 }}>

              {/* Info grid */}
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
                {[
                  ['Cliente',  pedido.cliente?.nombre || `#${pedido.cliente_id}`],
                  ['Estado',   pedido.estado],
                  ['Total',    `$${Number(pedido.total).toLocaleString('es-CO')}`],
                  ['Nodo',     pedido.nodo_origen || '—'],
                  ['Creado',   new Date(pedido.created_at).toLocaleString('es-CO')],
                  ['Notas',    pedido.notas || '—'],
                ].map(([k, v]) => (
                  <div key={k} style={{
                    padding:'11px 14px',
                    background: C.surface2, borderRadius:9,
                    border:`1px solid ${C.border}`,
                  }}>
                    <div style={{ fontSize:10, fontWeight:700, letterSpacing:'.06em', color: C.text3, textTransform:'uppercase', marginBottom:3 }}>{k}</div>
                    {k === 'Estado' ? (
                      <span style={{ fontWeight:700, color: ESTADO_COLORS[v] || C.text1, fontSize:13 }}>
                        ● {ESTADO_LABELS[v] || v}
                      </span>
                    ) : (
                      <div style={{ fontWeight:600, color: C.text1, fontSize:13 }}>{v}</div>
                    )}
                  </div>
                ))}
              </div>

              {/* Ítems */}
              {pedido.items?.length > 0 && (
                <div>
                  <Label>Ítems</Label>
                  <div style={{ border:`1px solid ${C.border}`, borderRadius:9, overflow:'hidden' }}>
                    {pedido.items.map((it, i) => (
                      <div key={i} style={{
                        display:'flex', justifyContent:'space-between', alignItems:'center',
                        padding:'10px 14px',
                        borderBottom: i < pedido.items.length - 1 ? `1px solid ${C.borderL}` : 'none',
                      }}>
                        <div>
                          <div style={{ fontWeight:600, fontSize:13, color: C.text1 }}>{it.producto}</div>
                          <div style={{ fontSize:11, color: C.text3 }}>
                            {it.cantidad} × ${Number(it.precio_unitario).toLocaleString('es-CO')}
                          </div>
                        </div>
                        <span style={{ fontWeight:700, fontSize:13, color: C.text1 }}>
                          ${(Number(it.cantidad) * Number(it.precio_unitario)).toLocaleString('es-CO')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Cambio de estado */}
              {TRANSICIONES[pedido.estado]?.length > 0 && (
                <div style={{
                  padding:16, background: C.surface2,
                  borderRadius:10, border:`1px solid ${C.border}`,
                }}>
                  <Label>Cambiar estado</Label>
                  <div style={{ display:'flex', gap:8 }}>
                    <Select value={nuevoEstado} onChange={e => setNuevoEstado(e.target.value)} style={{ flex:1 }}>
                      <option value="">— Selecciona —</option>
                      {TRANSICIONES[pedido.estado].map(e => (
                        <option key={e} value={e}>{ESTADO_LABELS[e]}</option>
                      ))}
                    </Select>
                    <button onClick={handleEstado} disabled={!nuevoEstado || saving} style={{
                      padding:'0 20px', borderRadius:7, fontWeight:700, fontSize:13,
                      background: nuevoEstado ? C.accent : C.surface2,
                      color:      nuevoEstado ? '#fff'    : C.text3,
                      border:`1px solid ${nuevoEstado ? C.accent : C.border}`,
                      whiteSpace:'nowrap',
                    }}>
                      {saving ? '…' : 'Aplicar'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div style={{ textAlign:'center', padding:40, color: C.text3 }}>
              <div style={{
                width:20, height:20, borderRadius:'50%', margin:'0 auto 10px',
                border:`2px solid ${C.border}`, borderTopColor: C.accent,
                animation:'spin .7s linear infinite',
              }} />
              Cargando…
            </div>
          )
        )}
      </div>
    </div>
  );
}
