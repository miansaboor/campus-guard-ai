import React, { useEffect, useState } from 'react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts'
import { api } from './api'

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
function useStore(key, seed) {
  const [v, set] = useState(() => read(key, seed))
  return [v, n => { localStorage.setItem(key, JSON.stringify(n)); set(n) }]
}
const audit = text => localStorage.setItem('audit', JSON.stringify([{ id:Date.now(), time:new Date().toLocaleString(), user:JSON.parse(sessionStorage.getItem('user'))?.email, action:text }, ...read('audit', [])].slice(0,200)))

function Table({ rows, cols, actions }) {
  const [q, setQ] = useState(''), [sort, setSort] = useState(cols[0]), [dir, setDir] = useState(1), [page, setPage] = useState(0)
  const found = rows.filter(r => cols.some(c => String(r[c]).toLowerCase().includes(q.toLowerCase()))).sort((a,b) => dir*String(a[sort]).localeCompare(String(b[sort])))
  const pages = Math.max(1, Math.ceil(found.length/8)), p = Math.min(page, pages-1)
  return <div className="card"><input className="inp mb-2 w-full" placeholder="Search" value={q} onChange={e => { setQ(e.target.value); setPage(0) }}/>
    <div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead><tr>{cols.map(c => <th key={c} className="p-2 capitalize cursor-pointer" onClick={() => { setDir(sort===c?-dir:1); setSort(c) }}>{c}{sort===c && (dir>0?' ▲':' ▼')}</th>)}</tr></thead>
      <tbody>{found.slice(p*8, p*8+8).map(r => <tr key={r.id} className="border-t border-slate-600/40">{cols.map(c => <td key={c} className="p-2">{r[c]}</td>)}{actions && <td className="p-2 whitespace-nowrap">{actions(r)}</td>}</tr>)}</tbody></table></div>
    {!found.length && <p className="p-2">No records found.</p>}
    <div className="flex gap-2 items-center mt-2 text-sm"><button className="btn" disabled={!p} onClick={() => setPage(p-1)}>Previous</button>Page {p+1} of {pages}<button className="btn" disabled={p>=pages-1} onClick={() => setPage(p+1)}>Next</button></div></div>
}

function Crud({ title, store, seed, fields }) {
  const [rows, save] = useStore(store, seed), [edit, setEdit] = useState(null)
  const blank = Object.fromEntries(Object.entries(fields).map(([k,o]) => [k, o ? o[0] : '']))
  const submit = e => { e.preventDefault(); const row = { ...edit, id:edit.id || Date.now() }
    save(edit.id ? rows.map(r => r.id===row.id ? row : r) : [row, ...rows]); audit(`${edit.id?'Edited':'Added'} ${title}: ${row.name}`); setEdit(null) }
  return <><h1 className="text-4xl mb-3">{title}</h1><button className="btn mb-3" onClick={() => setEdit(blank)}>Add new</button>
    {edit && <div className="fixed inset-0 bg-black/70 z-20 grid place-items-center p-4"><form onSubmit={submit} className="card w-full max-w-md flex flex-col gap-2 max-h-full overflow-auto">
      {Object.entries(fields).map(([k,o]) => <label key={k} className="text-sm capitalize">{k}{o ? <select className="inp w-full" value={edit[k]} onChange={e => setEdit({ ...edit, [k]:e.target.value })}>{o.map(x => <option key={x}>{x}</option>)}</select>
        : <input className="inp w-full" required pattern=".*\S.*" type={k==='email'?'email':'text'} value={edit[k]} onChange={e => setEdit({ ...edit, [k]:e.target.value })}/>}</label>)}
      <button className="btn">Save</button><button type="button" onClick={() => setEdit(null)}>Cancel</button></form></div>}
    <Table rows={rows} cols={Object.keys(fields)} actions={r => <><button className="underline mr-3" onClick={() => setEdit(r)}>Edit</button><button className="underline" onClick={() => { if (confirm(`Delete ${r.name}?`)) { save(rows.filter(x => x.id!==r.id)); audit(`Deleted ${title}: ${r.name}`) } }}>Delete</button></>}/></>
}

export const Cameras = () => <Crud title="Cameras" store="cameras" fields={{ name:null, location:null, source:['Webcam','Recorded Video','RTSP'], status:['Not Connected','Disabled'] }}
  seed={['Main Gate','Server Room','Parking'].map((n,i) => ({ id:i+1, name:n, location:n, source:'Recorded Video', status:'Not Connected' }))}/>
export const Users = () => <Crud title="Users" store="users" fields={{ name:null, email:null, role:['Security Officer','Administrator'], status:['Active','Disabled'] }}
  seed={[{ id:1, name:'Demo Admin', email:'admin@demo.test', role:'Administrator', status:'Active' }]}/>
export const Audit = () => <><h1 className="text-4xl mb-3">Audit logs</h1><Table rows={read('audit', [])} cols={['time','user','action']}/></>

const names = ['Person Detection','Weapon Detection','Fight Recognition','Person Tracking','Restricted Zone','Crowd Monitoring','Cigarette/Vape (experimental)']
export function Agents() {
  const [agents, save] = useStore('agents', names.map((name,i) => ({ name, on:false, min:60, ready:[0,1,4].includes(i) })))
  const change = (i, patch) => save(agents.map((a,j) => j===i ? { ...a, ...patch } : a))
  return <><h1 className="text-4xl mb-1">AI agents</h1><p className="text-sm text-slate-400 mb-3">These settings are saved for the future backend. They do not yet control the webcam detector.</p>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{agents.map((a,i) => <div key={a.name} className="card"><h2 className="text-xl">{a.name}</h2>
      <p className="text-sm mb-2">{a.ready ? 'Browser prototype available in Live Monitoring' : 'Model unavailable'}</p>
      <label className="block text-sm"><input type="checkbox" checked={a.on} onChange={e => { change(i, { on:e.target.checked }); audit(`${e.target.checked?'Enabled':'Disabled'} ${a.name}`) }}/> Enabled</label>
      <label className="block text-sm">Confidence {a.min}%<input className="w-full" type="range" min="30" max="95" value={a.min} onChange={e => change(i, { min:+e.target.value })}/></label></div>)}</div></>
}

export function Analytics() {
  const [all, setAll] = useState([]), [from, setFrom] = useState('')
  useEffect(() => { api.alerts().then(setAll) }, [])
  const rows = all.filter(a => !from || a.time.slice(0,10) >= from)
  const group = key => Object.entries(rows.reduce((m,a) => ({ ...m, [key(a)]:(m[key(a)]||0)+1 }), {})).sort().map(([name,count]) => ({ name, count }))
  return <><h1 className="text-4xl mb-1">Analytics</h1><p className="text-sm text-slate-400 mb-3">Includes seeded demo alerts.</p>
    <label className="text-sm">From date <input type="date" className="inp mb-3" value={from} onChange={e => setFrom(e.target.value)}/></label>
    <div className="grid gap-3 lg:grid-cols-2">{[['By day', a => a.time.slice(0,10)],['By type', a => a.type],['By camera', a => a.camera],['By review status', a => a.status],['By severity', a => a.severity],['By week (starting Monday)', a => { const d = new Date(a.time.slice(0,10)); d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7); return d.toISOString().slice(0,10) }]].map(([t,k]) =>
      <div key={t} className="card"><h2 className="text-xl mb-2">{t}</h2><ResponsiveContainer width="100%" height={220}><BarChart data={group(k)}><XAxis dataKey="name" stroke="#8aa" fontSize={11}/><YAxis allowDecimals={false} stroke="#8aa" width={28}/><Tooltip contentStyle={{ color:'#000' }}/><Bar dataKey="count" fill="#ffb454"/></BarChart></ResponsiveContainer></div>)}</div></>
}
