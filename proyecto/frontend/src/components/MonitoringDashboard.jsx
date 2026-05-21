import { useState, useEffect, useRef } from 'react';
import { NODOS } from '../services/api.js';

const MAX_PTS = 30;
const POLL_MS = 5_000;

function MetricCard({ label, value, sub, accent }) {
  return (
    <div style={{
      background:'var(--surface)', borderRadius:'var(--r)', border:'1px solid var(--border)',
      padding:'14px 16px', boxShadow:'var(--sh-xs)',
    }}>
      <div style={{ fontSize:11, fontWeight:700, letterSpacing:'.05em', color:'var(--text-3)', textTransform:'uppercase', marginBottom:6 }}>{label}</div>
      <div style={{ fontSize:22, fontWeight:800, color: accent||'var(--text-1)', lineHeight:1 }}>{value}</div>
      {sub&&<div style={{ fontSize:11, color:'var(--text-3)', marginTop:4 }}>{sub}</div>}
    </div>
  );
}

function SparkLine({ data, color }) {
  if (!data?.length) return <div style={{ height:48, display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, color:'var(--text-3)' }}>Sin datos</div>;
  const W=200, H=48, pad=4;
  const vals = data.map(d=>d.lat||0);
  const max  = Math.max(...vals, 1);
  const pts  = vals.map((v,i)=>`${pad+(i/(Math.max(vals.length-1,1)))*(W-pad*2)},${H-pad-(v/max)*(H-pad*2)}`).join(' ');
  const last = vals[vals.length-1];
  return (
    <div>
      <div style={{ display:'flex', justifyContent:'space-between', fontSize:11, color:'var(--text-3)', marginBottom:4 }}>
        <span>Latencia</span><span style={{ fontWeight:700, color }}>{last}ms</span>
      </div>
      <svg width={W} height={H} style={{ overflow:'visible' }}>
        <defs>
          <linearGradient id={`g${color.replace('#','')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity=".15"/>
            <stop offset="100%" stopColor={color} stopOpacity="0"/>
          </linearGradient>
        </defs>
        <polyline fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" points={pts} />
        <polyline fill={`url(#g${color.replace('#','')})`} stroke="none"
          points={`${pad},${H} ${pts} ${W-pad},${H}`} />
      </svg>
    </div>
  );
}

function TopologySVG({ statuses }) {
  const W=380, H=180;
  const nodes = [
    { id:'browser',  x:36,  y:90, label:'Browser', icon:'🌐' },
    { id:'nginx',    x:140, y:90, label:'NGINX',    icon:'⚖️' },
    { id:'n1',       x:250, y:40, label:'Node 1',   icon:'⚡', status: statuses.node1 },
    { id:'n2',       x:250, y:140,label:'Node 2',   icon:'⚡', status: statuses.node2 },
    { id:'db',       x:345, y:90, label:'MySQL',    icon:'🗄️' },
  ];
  const edges = [
    ['browser','nginx'], ['nginx','n1'], ['nginx','n2'], ['n1','db'], ['n2','db'],
  ];
  const pos = Object.fromEntries(nodes.map(n=>[n.id,{x:n.x,y:n.y}]));
  const nodeColor = s => s === 'offline' ? 'var(--red)' : s ? 'var(--green)' : 'var(--text-3)';

  return (
    <svg width={W} height={H}>
      <defs>
        <marker id="arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto">
          <path d="M0,0 L5,2.5 L0,5 Z" fill="var(--border)" />
        </marker>
      </defs>
      {edges.map(([a,b],i)=>{
        const A=pos[a], B=pos[b];
        const dx=B.x-A.x, dy=B.y-A.y, len=Math.sqrt(dx*dx+dy*dy);
        const r=20;
        const x1=A.x+dx/len*r, y1=A.y+dy/len*r;
        const x2=B.x-dx/len*r, y2=B.y-dy/len*r;
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--border)" strokeWidth={1.5} strokeDasharray="4 3" markerEnd="url(#arrow)" />;
      })}
      {nodes.map(n=>(
        <g key={n.id}>
          <circle cx={n.x} cy={n.y} r={20} fill="var(--surface)" stroke={n.status!==undefined?nodeColor(n.status):'var(--border)'} strokeWidth={n.status!==undefined?2:1.5} />
          <text x={n.x} y={n.y+5} textAnchor="middle" fontSize={13}>{n.icon}</text>
          <text x={n.x} y={n.y+32} textAnchor="middle" fontSize={9} fontWeight="600" fill="var(--text-3)">{n.label}</text>
          {n.status !== undefined && (
            <circle cx={n.x+15} cy={n.y-15} r={5} fill={nodeColor(n.status)} stroke="var(--surface)" strokeWidth={1.5} />
          )}
        </g>
      ))}
    </svg>
  );
}

export default function MonitoringDashboard() {
  const [data,    setData]   = useState({node1:null, node2:null});
  const [history, setHist]   = useState({node1:[],   node2:[]});
  const [events,  setEvents] = useState([]);
  const prevRef = useRef({});

  useEffect(()=>{
    const poll = async () => {
      const results = await Promise.all(NODOS.map(async(n,i)=>{
        const t0=Date.now();
        try {
          const res=await fetch(`${n.url}/status`,{signal:AbortSignal.timeout(4000)});
          const d=await res.json();
          return {key:`node${i+1}`,data:d,lat:Date.now()-t0,ok:true,status:d.estado||'online'};
        } catch { return {key:`node${i+1}`,data:null,lat:null,ok:false,status:'offline'}; }
      }));
      const newData={...data};
      const newHist={node1:[...history.node1],node2:[...history.node2]};
      const newEvts=[];
      results.forEach(({key,data:d,lat,status})=>{
        newData[key]=d;
        const h=newHist[key];
        h.push({ts:Date.now(),lat:lat||0});
        if(h.length>MAX_PTS) h.shift();
        const prev=prevRef.current[key];
        if(prev&&prev!==status) newEvts.push({id:Date.now()+Math.random(), ts:new Date().toLocaleTimeString('es-CO'), msg:`${key}: ${prev} → ${status}`, ok:status!=='offline'});
        prevRef.current[key]=status;
      });
      setData(newData);
      setHist(newHist);
      if(newEvts.length) setEvents(p=>[...newEvts,...p].slice(0,20));
    };
    poll();
    const id=setInterval(poll,POLL_MS);
    return ()=>clearInterval(id);
  },[]);

  const statuses = {
    node1: data.node1?.estado||null,
    node2: data.node2?.estado||null,
  };

  const Card = ({children, style={}}) => (
    <div style={{ background:'var(--surface)', borderRadius:'var(--r-lg)', border:'1px solid var(--border)', boxShadow:'var(--sh-sm)', padding:20, ...style }}>{children}</div>
  );
  const SectionTitle = ({children}) => (
    <div style={{ fontSize:11, fontWeight:700, letterSpacing:'.06em', color:'var(--text-3)', textTransform:'uppercase', marginBottom:14 }}>{children}</div>
  );

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:16 }}>

      {/* Row 1: topology + metrics */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:16 }}>
        <Card style={{ gridColumn:'1/2' }}>
          <SectionTitle>Topología</SectionTitle>
          <div style={{ display:'flex', justifyContent:'center' }}>
            <TopologySVG statuses={statuses} />
          </div>
        </Card>

        {/* Node 1 */}
        <Card>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
            <SectionTitle>Node 1</SectionTitle>
            <span style={{
              fontSize:11, fontWeight:700, padding:'2px 8px', borderRadius:99,
              background: data.node1?.estado==='offline'?'var(--red-light)':'var(--green-light)',
              color: data.node1?.estado==='offline'?'var(--red)':'var(--green)',
            }}>{data.node1?.estado||'—'}</span>
          </div>
          {data.node1 ? (<>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:14 }}>
              <MetricCard label="CPU" value={`${data.node1.cpu_percent}%`} />
              <MetricCard label="RAM" value={`${data.node1.memoria_percent}%`} />
              <MetricCard label="Requests" value={data.node1.requests_totales} />
              <MetricCard label="DB" value={data.node1.db_master?'OK':'Error'} accent={data.node1.db_master?'var(--green)':'var(--red)'} />
            </div>
            <SparkLine data={history.node1} color="var(--accent)" />
          </>) : <div style={{ color:'var(--text-3)', fontSize:12 }}>Sin conexión</div>}
        </Card>

        {/* Node 2 */}
        <Card>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
            <SectionTitle>Node 2</SectionTitle>
            <span style={{
              fontSize:11, fontWeight:700, padding:'2px 8px', borderRadius:99,
              background: data.node2?.estado==='offline'?'var(--red-light)':'var(--green-light)',
              color: data.node2?.estado==='offline'?'var(--red)':'var(--green)',
            }}>{data.node2?.estado||'—'}</span>
          </div>
          {data.node2 ? (<>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:14 }}>
              <MetricCard label="CPU" value={`${data.node2.cpu_percent}%`} />
              <MetricCard label="RAM" value={`${data.node2.memoria_percent}%`} />
              <MetricCard label="Requests" value={data.node2.requests_totales} />
              <MetricCard label="DB" value={data.node2.db_master?'OK':'Error'} accent={data.node2.db_master?'var(--green)':'var(--red)'} />
            </div>
            <SparkLine data={history.node2} color="#F76707" />
          </>) : <div style={{ color:'var(--text-3)', fontSize:12 }}>Sin conexión</div>}
        </Card>
      </div>

      {/* Row 2: event log */}
      <Card>
        <SectionTitle>Log de eventos ({events.length})</SectionTitle>
        {events.length===0 ? (
          <div style={{ color:'var(--text-3)', fontSize:12, textAlign:'center', padding:'16px 0' }}>Sin eventos registrados.</div>
        ) : (
          <div style={{ maxHeight:160, overflowY:'auto', display:'flex', flexDirection:'column', gap:0 }}>
            {events.map(e=>(
              <div key={e.id} style={{
                display:'flex', gap:14, padding:'7px 0',
                borderBottom:'1px solid var(--border-light)', fontSize:12,
                alignItems:'center',
              }}>
                <span style={{ color:'var(--text-3)', fontVariantNumeric:'tabular-nums', minWidth:56 }}>{e.ts}</span>
                <span style={{
                  width:6, height:6, borderRadius:'50%', flexShrink:0,
                  background: e.ok?'var(--green)':'var(--red)',
                }} />
                <span style={{ color:'var(--text-2)' }}>{e.msg}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
