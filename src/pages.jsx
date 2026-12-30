import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts'
import { api, DEMO } from './api'
import { read, MODULES, modules } from './store'

export function Stats({ alerts }) {
  const cams = read('cameras', [1,2,3]).length + 1, live = sessionStorage.getItem('persons'), active = live === null ? 0 : 1
  const n = f => alerts.filter(f).length
  const tiles = [['Cameras',cams],['Active',active,'ok'],['Offline / not connected',cams-active],['Persons in live frame',live ?? 0],
    ['Pending alerts',n(a=>a.status==='Pending'),'warn'],['Critical pending',n(a=>a.severity==='Critical'&&a.status==='Pending'),'crit'],['Confirmed incidents',n(a=>a.status==='Confirmed')],['False alarms',n(a=>a.status==='False Alarm')]]
  return <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-3">{tiles.map(([l,v,t]) => <div key={l} className={`card stat ${t||''}`}><p className="text-sm text-slate-400">{l}</p><p className="big text-4xl">{v}</p></div>)}</div>
}
export function Overview({ alerts }) {
  const days = Object.entries(alerts.reduce((m,a) => ({ ...m, [a.time.slice(0,10)]:(m[a.time.slice(0,10)]||0)+1 }), {})).sort().map(([day,count]) => ({ day, count }))
  return <div className="grid lg:grid-cols-2 gap-3 mt-3">
    <div className="card"><h2 className="text-xl mb-2">Threat activity</h2><ResponsiveContainer width="100%" height={200}><AreaChart data={days}><XAxis dataKey="day" fontSize={11}/><YAxis allowDecimals={false} width={28}/><Tooltip contentStyle={{color:'#000'}}/><Area dataKey="count" stroke="#2dd4bf" fill="#2dd4bf33"/></AreaChart></ResponsiveContainer></div>
    <div className="card"><h2 className="text-xl mb-2">Recent activity</h2>{[...alerts].sort((a,b)=>b.time.localeCompare(a.time)).slice(0,5).map(a => <p key={a.id} className="text-sm py-1 border-t border-slate-600/40">{new Date(a.time).toLocaleString()}: {a.type}, {a.camera} ({a.status})</p>)}
      <div className="flex gap-2 mt-3 flex-wrap"><Link className="btn" to="/live">Open live monitoring</Link><Link className="btn" to="/alerts">Review alerts</Link></div></div></div>
}
export function Settings({ user }) {
  const [p, setP] = useState(() => read('prefs', { name:'', sound:true })), [mods, setM] = useState(modules), [msg, setMsg] = useState('')
  const save = e => { e.preventDefault(); localStorage.setItem('prefs', JSON.stringify(p)); localStorage.setItem('modules', JSON.stringify(mods)); setMsg('Settings saved') }
  return <><h1 className="text-4xl mb-3">Settings</h1><form onSubmit={save} className="card max-w-lg flex flex-col gap-3">
    <label className="text-sm">Display name<input className="inp w-full" value={p.name} onChange={e=>setP({...p,name:e.target.value})}/></label>
    <label><input type="checkbox" checked={p.sound} onChange={e=>setP({...p,sound:e.target.checked})}/> Alarm sound for new alerts</label>
    <button type="button" className="btn" onClick={() => localStorage.setItem('light', document.documentElement.classList.toggle('light')?'1':'')}>Switch light / dark theme</button>
    {user.role==='admin' && MODULES.map(([k,label]) => <label key={k} className="text-sm">{label} threshold: {mods[k].min}%<input className="w-full" type="range" min="30" max="95" value={mods[k].min} onChange={e=>setM({...mods,[k]:{...mods[k],min:+e.target.value}})}/></label>)}
    <button className="btn">Save settings</button><p className="text-sm text-green-400">{msg}</p>
    <p className="text-sm text-slate-400">Signed in as {user.email} ({user.role}). Data source: {DEMO?'this browser (demo mode)':'FastAPI backend'}.</p></form></>
}
export function Detection({ user }) {
  const [m, setM] = useState(modules), admin = user.role==='admin'
  const toggle = k => { const n = {...m,[k]:{...m[k],on:!m[k].on}}; localStorage.setItem('modules', JSON.stringify(n)); setM(n) }
  return <><h1 className="text-4xl mb-3">AI detection</h1><div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">{MODULES.map(([k,label,category,model,status]) => <div key={k} className="card stat"><h2 className="text-xl">{label}</h2>
    <p className="text-sm text-slate-400">{category}. {model}</p><p className={`text-sm my-2 ${status==='Working prototype'?'text-green-400':'text-amber-400'}`}>{status}. {m[k].on?'Enabled':'Disabled'}. Threshold {m[k].min}%</p>
    <button className="btn" disabled={!admin} onClick={()=>toggle(k)}>{m[k].on?'Disable':'Enable'}</button></div>)}</div>
    <p className="text-sm text-slate-400 mt-3">Thresholds are set in Settings. The gun and cigarette model uses its own fixed score cut-off.</p></>
}
