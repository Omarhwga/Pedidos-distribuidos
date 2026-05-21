import { useState, useEffect, useCallback } from 'react';
import { useApi } from './hooks/useApi.js';
import { pedidosApi } from './services/api.js';
import NodeStatusBar       from './components/NodeStatusBar.jsx';
import PedidoTable         from './components/PedidoTable.jsx';
import PedidoForm          from './components/PedidoForm.jsx';
import MonitoringDashboard from './components/MonitoringDashboard.jsx';

/* ── Toast ─────────────────────────────────────────────────── */
function Toast({ toasts }) {
  return (
    <div style={{ position:'fixed', bottom:24, right:24, zIndex:2000, display:'flex', flexDirection:'column', gap:8 }}>
      {toasts.map(t=>(
        <div key={t.id} style={{
          display:'flex', alignItems:'center', gap:10,
          background:'var(--surface)', border:'1px solid var(--border)',
          borderLeft:`3px solid ${t.type==='error'?'var(--red)':'var(--green)'}`,
          borderRadius:'var(--r)', padding:'11px 16px',
          boxShadow:'var(--sh-lg)', fontSize:13, fontWeight:500,
          color:'var(--text-1)', animation:'fadeIn .2s ease',
          minWidth:260,
        }}>
          <span style={{ fontSize:15 }}>{t.type==='error'?'⚠️':'✓'}</span>
          {t.msg}
        </div>
      ))}
    </div>
  );
}

/* ── Stat chips en el header de la sección ─────────────────── */
function StatChip({ label, value, color }) {
  return (
    <div style={{
      display:'flex', flexDirection:'column', alignItems:'center',
      padding:'8px 18px', background:'var(--surface)',
      border:'1px solid var(--border)', borderRadius:'var(--r)',
      boxShadow:'var(--sh-xs)',
    }}>
      <span style={{ fontSize:20, fontWeight:800, color: color||'var(--text-1)' }}>{value}</span>
      <span style={{ fontSize:10, fontWeight:700, letterSpacing:'.05em', color:'var(--text-3)', textTransform:'uppercase' }}>{label}</span>
    </div>
  );
}

export default function App() {
  const [tab,       setTab]      = useState('pedidos');
  const [formState, setForm]     = useState(null);
  const [toasts,    setToasts]   = useState([]);

  const { data: pedidos, status, request: fetchPedidos, invalidateCache } = useApi('pedidos-list');

  const load = useCallback(()=>{ invalidateCache(); fetchPedidos(pedidosApi.listar()); }, [fetchPedidos, invalidateCache]);
  useEffect(()=>{ load(); }, []);

  const addToast = useCallback((msg, type='success')=>{
    const id = Date.now();
    setToasts(p=>[...p,{id,msg,type}]);
    setTimeout(()=>setToasts(p=>p.filter(t=>t.id!==id)), 4000);
  }, []);

  const { request: doDelete } = useApi();
  const handleDelete = useCallback(async id => {
    if (!confirm(`¿Eliminar pedido #${id}? Esta acción no se puede deshacer.`)) return;
    const res = await doDelete(pedidosApi.eliminar(id), { method:'DELETE' });
    if (res !== null) { addToast(`Pedido #${id} eliminado.`); load(); }
  }, [doDelete, addToast, load]);

  /* ── stats ── */
  const stats = {
    total:     (pedidos||[]).length,
    pendiente: (pedidos||[]).filter(p=>p.estado==='pendiente').length,
    en_proceso:(pedidos||[]).filter(p=>p.estado==='en_proceso').length,
    entregado: (pedidos||[]).filter(p=>p.estado==='entregado').length,
  };

  const NAV = [
    { id:'pedidos', label:'Pedidos',     icon:<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/></svg> },
    { id:'monitor', label:'Monitoreo',   icon:<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg> },
  ];

  return (
    <div style={{ minHeight:'100vh', background:'var(--bg)', display:'flex', flexDirection:'column' }}>

      {/* ── Header principal ── */}
      <header style={{
        height:'var(--header-h)', background:'var(--surface)',
        borderBottom:'1px solid var(--border)',
        display:'flex', alignItems:'center', padding:'0 28px',
        position:'sticky', top:0, zIndex:100,
        boxShadow:'var(--sh-xs)',
      }}>
        <div style={{ display:'flex', alignItems:'center', gap:10, marginRight:32 }}>
          <div style={{
            width:30, height:30, borderRadius:8,
            background:'var(--accent)', display:'flex', alignItems:'center', justifyContent:'center',
          }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
              <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/>
            </svg>
          </div>
          <div>
            <div style={{ fontWeight:800, fontSize:14, color:'var(--text-1)', lineHeight:1.2 }}>OrderHub</div>
            <div style={{ fontSize:10, color:'var(--text-3)', fontWeight:500 }}>Distributed</div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ display:'flex', gap:2 }}>
          {NAV.map(n=>(
            <button key={n.id} onClick={()=>setTab(n.id)} style={{
              display:'flex', alignItems:'center', gap:6,
              padding:'6px 14px', borderRadius:'var(--r-sm)',
              fontSize:13, fontWeight:600,
              background: tab===n.id ? 'var(--accent-light)' : 'transparent',
              color:       tab===n.id ? 'var(--accent)'       : 'var(--text-2)',
              border:      tab===n.id ? '1px solid var(--accent)30' : '1px solid transparent',
            }}>
              {n.icon}{n.label}
            </button>
          ))}
        </nav>

        {/* Right side: nuevo pedido */}
        <div style={{ marginLeft:'auto' }}>
          <button onClick={()=>setForm('new')} style={{
            display:'flex', alignItems:'center', gap:6,
            padding:'0 16px', height:34, borderRadius:'var(--r-sm)',
            background:'var(--accent)', color:'#fff',
            fontWeight:700, fontSize:13,
            boxShadow:'0 2px 8px var(--accent)35',
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Nuevo pedido
          </button>
        </div>
      </header>

      {/* ── Node status bar ── */}
      <NodeStatusBar onToast={addToast} />

      {/* ── Main content ── */}
      <main style={{ flex:1, padding:'24px 28px', maxWidth:1320, width:'100%', margin:'0 auto' }}>
        {tab==='pedidos'&&(
          <div className="animate-fade">
            {/* Stats row */}
            <div style={{ display:'flex', gap:10, marginBottom:20, flexWrap:'wrap' }}>
              <StatChip label="Total"      value={stats.total}     />
              <StatChip label="Pendientes" value={stats.pendiente}  color="var(--amber)" />
              <StatChip label="En proceso" value={stats.en_proceso} color="var(--blue)" />
              <StatChip label="Entregados" value={stats.entregado}  color="var(--green)" />
            </div>

            {/* Error banner */}
            {status==='error'&&(
              <div style={{
                display:'flex', alignItems:'center', gap:10,
                background:'var(--red-light)', border:'1px solid var(--red)22', color:'var(--red)',
                borderRadius:'var(--r)', padding:'12px 16px', marginBottom:16, fontSize:13,
              }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                No se pudieron cargar los pedidos. El balanceador de carga puede estar inactivo.
                <button onClick={load} style={{
                  marginLeft:'auto', padding:'4px 12px', borderRadius:'var(--r-sm)',
                  background:'var(--red)', color:'#fff', fontSize:12, fontWeight:600, border:'none',
                }}>Reintentar</button>
              </div>
            )}

            <PedidoTable
              pedidos={pedidos||[]}
              loading={status==='loading'||status==='retrying'}
              onSelect={p=>setForm(p.id)}
              onDelete={handleDelete}
            />
          </div>
        )}

        {tab==='monitor'&&(
          <div className="animate-fade">
            <h2 style={{ fontSize:18, fontWeight:800, color:'var(--text-1)', marginBottom:20 }}>
              Monitoreo del sistema
            </h2>
            <MonitoringDashboard />
          </div>
        )}
      </main>

      {/* ── Modal ── */}
      {formState!==null&&(
        <PedidoForm
          pedidoId={formState==='new'?null:formState}
          onClose={()=>setForm(null)}
          onSaved={()=>{ setForm(null); load(); addToast('Operación completada correctamente.'); }}
        />
      )}

      <Toast toasts={toasts} />
    </div>
  );
}
