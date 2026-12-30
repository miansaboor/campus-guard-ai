import React, { useEffect, useState, useCallback } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, NavLink, Navigate, useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { api, DEMO } from './api'
import './index.css'
import { Cameras, Users, Audit, Analytics } from './admin'
import { Stats, Overview, Settings, Detection } from './pages'
import { LayoutDashboard, Cctv, Bot, Bell, Shapes, QrCode, FileClock, BarChart3, Users as UsersIcon, Settings as Gear, Video, ScrollText, LogOut, Menu } from 'lucide-react'
import Live from './live'
import { Visitors, Incidents } from './visitors'

function useData(fn) {
  const [data, set] = useState(null), [error, setError] = useState('')
  const reload = useCallback(() => fn().then(d => { set(d); setError('') }).catch(e => setError(e.message)), [fn])
  useEffect(() => { reload() }, [reload])
  return { data, error, reload }
}
const State = ({ error, data }) => error ? <p className="text-red-400">{error}</p> : !data ? <p>Loading…</p> : null

function Login({ onLogin }) {
  const [f, set] = useState({ email:'', password:'' }), [show, setShow] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [keep, setKeep] = useState(false)
  const submit = async e => { e.preventDefault(); setBusy(true); try { onLogin(await api.login(f.email, f.password), keep) } catch (x) { setErr(x.message); setBusy(false) } }
  return <div className="beam min-h-screen grid md:grid-cols-2 items-center gap-8 p-6">
  <div className="max-w-md mx-auto"><h1 className="text-6xl leading-none">Campus Guard AI</h1><p className="mt-4 text-lg text-slate-300">The AI flags it. Your security team decides.</p><div className="radar" aria-hidden="true"><b/>{[0,35,70,105].map(g => <i key={g} style={{ '--g':g+'px', '--z':g/2+'px' }}/>)}</div></div>
  <form onSubmit={submit} className="card w-full max-w-sm mx-auto flex flex-col gap-3"><h2 className="text-2xl">Sign in to the control room</h2>
    <input className="inp" type="email" required placeholder="Email" onChange={e => set({ ...f, email:e.target.value })}/>
    <input className="inp" type={show?'text':'password'} required minLength={6} placeholder="Password" onChange={e => set({ ...f, password:e.target.value })}/>
    <label className="text-sm"><input type="checkbox" onChange={() => setShow(!show)}/> Show password</label>
    <label className="text-sm"><input type="checkbox" onChange={e => setKeep(e.target.checked)}/> Remember me</label>
    {err && <p className="text-red-400 text-sm">{err}</p>}
    <button className="btn" disabled={busy}>{busy?'Signing in…':'Sign in'}</button>
    {DEMO && <p className="text-xs text-slate-400">Demo: admin@demo.test or staff@demo.test, password demo123</p>}
  </form></div>
}

const spots = { 'Main Gate':[70,150], 'Server Room':[250,60], 'Parking':[390,145], 'Live Camera':[250,175] }
function Dashboard() {
  const { data, error } = useData(api.alerts), go = useNavigate()
  if (!data) return <State error={error}/>
  const open = data.filter(a => a.status==='Pending')
  return <><h1 className="text-4xl mb-1">{open.length ? `${open.length} alerts need your review` : 'All alerts reviewed'}</h1>
    <p className="text-slate-400 mb-4">{data.filter(a => a.status==='Confirmed').length} confirmed, {data.filter(a => a.status==='False Alarm').length} false alarms</p>
    <Stats alerts={data}/><div className="card map3d"><h2 className="text-xl">Campus map</h2><p className="text-sm text-slate-400">Schematic layout. Select a location to see its alerts.</p>
      <svg viewBox="0 0 460 210" className="w-full mt-2">
        <path d="M70 150 H390 M250 150 V60" stroke="#2b535b" strokeWidth="14" fill="none" strokeLinecap="round"/>
        {[[110,40,90,75],[285,35,120,65],[140,170,150,30]].map(([x,y,w,h]) => <rect key={x} x={x} y={y} width={w} height={h} rx="6" fill="#173840"/>)}
        {Object.entries(spots).map(([name,[x,y]]) => { const n = open.filter(a => a.camera===name).length
          return <g key={name} role="button" tabIndex="0" className="cursor-pointer" onClick={() => go('/alerts?q='+name)} onKeyDown={e => e.key==='Enter' && go('/alerts?q='+name)}>
            {n>0 && <circle cx={x} cy={y} r="11" fill="#ff5d5d" className="ping"/>}
            <circle cx={x} cy={y} r="11" fill={n?'#ff5d5d':'#5ee0b0'}/>
            <text x={x} y={y+4} textAnchor="middle" fontSize="12" fontWeight="600" fill="#0b1d21">{n}</text>
            <text x={x} y={y+28} textAnchor="middle" fontSize="12" fill="#e6f0ee">{name}</text></g> })}
      </svg></div><Overview alerts={data}/></>
}

function Alerts({ user }) {
  const { data, error, reload } = useData(api.alerts)
  const [params] = useSearchParams(), [q, setQ] = useState(params.get('q') || ''), [sev, setSev] = useState(''), [st, setSt] = useState(''), [notes, setNotes] = useState({}), [msg, setMsg] = useState('')
  if (!data) return <State error={error}/>
  const review = async (a, status) => {
    if (!confirm(`${status}: ${a.id}?`)) return
    try { await api.review(a.id, { status, remarks: notes[a.id] || '', reviewer: user.email }); setMsg(`${a.id} saved`); reload() } catch (e) { setMsg(e.message) }
  }
  const rows = data.filter(a => (!sev || a.severity===sev) && (!st || a.status===st) && `${a.id} ${a.type} ${a.camera}`.toLowerCase().includes(q.toLowerCase()))
  const remove = async list => {
    const done = list.filter(a => a.status==='Confirmed').length
    if (!confirm(`Delete ${list.length} alert(s) permanently?${done ? ` ${done} confirmed incident(s) will also be removed.` : ''}`)) return
    try { await api.deleteAlerts(list.map(a => a.id)); setMsg(`${list.length} alert(s) deleted`) } catch (e) { setMsg(e.message) }
    reload()
  }
  return <><h1>Alerts</h1><div className="flex flex-wrap gap-2 mb-3"><input className="inp flex-1" placeholder="Search alerts" value={q} onChange={e => setQ(e.target.value)}/>
    <select className="inp" value={sev} onChange={e => setSev(e.target.value)}><option value="">All severity</option><option>Critical</option><option>Warning</option></select><select className="inp" value={st} onChange={e => setSt(e.target.value)}><option value="">All status</option><option>Pending</option><option>Confirmed</option><option>False Alarm</option></select></div>
    {user.role==='admin' && rows.length > 0 && <button className="btn mb-3" onClick={() => remove(rows)}>Delete all shown ({rows.length})</button>}
    {msg && <p className="text-green-400 mb-2">{msg}</p>}{!rows.length && <p>No alerts found.</p>}
    {rows.map(a => <div key={a.id} className={`card mb-3 ${a.severity==='Critical'?'alert-crit':'alert-warn'}`}>
      <p><b className={a.severity==='Critical'?'text-red-400':'text-amber-400'}>{a.severity}</b> · {a.id} · {a.type} · {a.camera}{a.confidence ? ` · ${Math.round(a.confidence*100)}% confidence` : ''}</p>
      <p className="text-sm text-slate-400">{new Date(a.time).toLocaleString()} · {a.status}{a.reviewer && ` by ${a.reviewer}, ${new Date(a.reviewedAt).toLocaleString()}. ${a.remarks}`}</p>
      {a.snapshot && <img src={a.snapshot} alt="Evidence" className="w-64 rounded mt-2"/>}
      {a.status==='Pending' && <div className="flex flex-wrap gap-2 mt-2"><input className="inp flex-1" placeholder="Remarks" onChange={e => setNotes({ ...notes, [a.id]:e.target.value })}/>
        <button className="btn" onClick={() => review(a,'Confirmed')}>Confirm incident</button><button className="btn" onClick={() => review(a,'False Alarm')}>False alarm</button></div>}
      {user.role==='admin' && <button className="underline text-sm text-red-400 mt-2" onClick={() => remove([a])}>Delete alert</button>}
    </div>)}</>
}

const cross = (a,b,c) => (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
const hits = (a,b,c,d) => cross(a,b,c)*cross(a,b,d)<0 && cross(c,d,a)*cross(c,d,b)<0
const valid = p => p.length>=3 && !p.some((a,i) => p.some((c,j) => j>i && hits(a,p[(i+1)%p.length],c,p[(j+1)%p.length])))
const blank = { id:null, name:'', camera:'Live Camera', points:[], active:true }

function Zones() {
  const { data, error, reload } = useData(api.zones)
  const [z, set] = useState(blank), [msg, setMsg] = useState('')
  if (!data) return <State error={error}/>
  const click = e => { const r = e.currentTarget.getBoundingClientRect(); set({ ...z, points:[...z.points, { x:+((e.clientX-r.left)/r.width).toFixed(4), y:+((e.clientY-r.top)/r.height).toFixed(4) }] }) }
  const act = async fn => { try { await fn(); setMsg('Saved'); reload() } catch (e) { setMsg(e.message) } }
  const submit = () => !z.name.trim() || !valid(z.points) ? setMsg('Enter a name and at least 3 points with no crossing edges')
    : act(async () => { await api.saveZone({ ...z, id:z.id || crypto.randomUUID() }); set(blank) })
  return <><h1>Restricted zones</h1><div className="flex flex-wrap gap-2 mb-3">
    <input className="inp" placeholder="Zone name" value={z.name} onChange={e => set({ ...z, name:e.target.value })}/>
    <select className="inp" value={z.camera} onChange={e => set({ ...z, camera:e.target.value, points:[] })}>{['Live Camera', ...JSON.parse(localStorage.getItem('cameras') || '[{"name":"Main Gate"},{"name":"Server Room"},{"name":"Parking"}]').map(c => c.name)].map(c => <option key={c}>{c}</option>)}</select>
    <button className="btn" onClick={submit}>Save zone</button><button className="btn" onClick={() => set({ ...z, points:z.points.slice(0,-1) })}>Undo point</button><button className="btn" onClick={() => set(blank)}>Clear</button></div>
    <p className="text-sm text-amber-400 mb-2">{msg || 'Placeholder canvas, not a camera feed. Click to add points.'}</p>
    <svg viewBox="0 0 1 1" preserveAspectRatio="none" onClick={click} className="w-full aspect-video bg-slate-800 cursor-crosshair">
      <polygon points={z.points.map(p => `${p.x},${p.y}`).join(' ')} fill="#ff5d5d44" stroke="#ff5d5d" strokeWidth=".004"/>
      {z.points.map((p,i) => <circle key={i} cx={p.x} cy={p.y} r=".008" fill="white"/>)}</svg>
    {data.map(x => <div key={x.id} className="card mt-2 flex flex-wrap gap-2 items-center"><span className="flex-1">{x.name} · {x.camera} · {x.active?'Active':'Inactive'}</span>
      <button className="btn" onClick={() => set(x)}>Edit</button><button className="btn" onClick={() => act(() => api.saveZone({ ...x, active:!x.active }))}>{x.active?'Deactivate':'Activate'}</button>
      <button className="btn" onClick={() => confirm('Delete zone?') && act(() => api.deleteZone(x.id))}>Delete</button></div>)}</>
}

function App() {
  const { pathname } = useLocation()
  const [user, setUser] = useState(() => JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user'))), [small, setSmall] = useState(false)
  useEffect(() => { user && sessionStorage.setItem('user', JSON.stringify(user)) }, [user])
  const login = (u, keep) => { if (keep) localStorage.setItem('user', JSON.stringify(u)); sessionStorage.setItem('user', JSON.stringify(u)); setUser(u) }
  const logout = async () => { try { await api.logout() } finally { sessionStorage.clear(); localStorage.removeItem('user'); setUser(null) } }
  if (!user) return <Login onLogin={login}/>
  const admin = user.role==='admin'
  return <div className="md:flex min-h-screen">
    <nav className={`side bg-[#0d1626] p-3 flex flex-wrap md:flex-col md:flex-nowrap gap-1 ${small?'md:w-16':'md:w-60'}`}><button aria-label="Collapse sidebar" className="p-2" onClick={() => setSmall(!small)}><Menu size={20}/></button>{!small && <b className="big text-2xl px-2 md:mb-3">Campus Guard AI</b>}
      {[['/','Dashboard',LayoutDashboard],['/live','Live Monitoring',Cctv],['/detection','AI Detection',Bot],['/alerts','Alerts',Bell],['/zones','Restricted Zones',Shapes,1],['/visitors','Visitors',QrCode],['/incidents','Incidents',FileClock],['/analytics','Analytics',BarChart3],['/users','User Management',UsersIcon,1],['/settings','Settings',Gear],['/cameras','Cameras',Video,1],['/audit','Audit Logs',ScrollText,1]].filter(x => admin || !x[3]).map(([to,label,Icon]) => <NavLink key={to} to={to} title={label} className="flex items-center gap-3"><Icon size={18}/>{!small && label}</NavLink>)}
      <button onClick={logout} title="Logout" className="flex items-center gap-3 px-3 py-2"><LogOut size={18}/>{!small && 'Logout'}</button></nav>
    <main className="flex-1 p-4 min-w-0"><p className="text-xs text-slate-400 mb-3">{user.email} ({user.role}){DEMO && ' · DEMO MODE: data is stored in this browser; seeded alerts are samples'}</p>
      <div key={pathname} className="page"><Routes><Route path="/" element={<Dashboard/>}/><Route path="/alerts" element={<Alerts user={user}/>}/><Route path="/detection" element={<Detection user={user}/>}/><Route path="/settings" element={<Settings user={user}/>}/><Route path="/live" element={<Live/>}/><Route path="/incidents" element={<Incidents/>}/><Route path="/visitors" element={<Visitors/>}/><Route path="/analytics" element={<Analytics/>}/>{admin && [['cameras',Cameras],['users',Users],['audit',Audit]].map(([p,C]) => <Route key={p} path={'/'+p} element={<C/>}/>)}<Route path="/zones" element={admin?<Zones/>:<Navigate to="/"/>}/><Route path="*" element={<Navigate to="/"/>}/></Routes></div></main></div>
}
if (localStorage.getItem('light')) document.documentElement.classList.add('light')
addEventListener('pointermove', e => { document.querySelectorAll('.stat').forEach(el => { const r = el.getBoundingClientRect(), x = (e.clientX-r.left)/r.width-.5, y = (e.clientY-r.top)/r.height-.5, over = Math.abs(x)<=.5 && Math.abs(y)<=.5
  el.style.setProperty('--rx', over ? -y*14+'deg' : '0deg'); el.style.setProperty('--ry', over ? x*14+'deg' : '0deg') }) })
createRoot(document.getElementById('root')).render(<BrowserRouter><App/></BrowserRouter>)
