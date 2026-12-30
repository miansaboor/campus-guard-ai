import React, { useEffect, useState, useRef } from 'react'
import QRCode from 'qrcode'
import jsQR from 'jsqr'
import { api } from './api'

export function Visitors() {
  const [list, setList] = useState([]), [f, setF] = useState({ name:'', purpose:'', until:'' }), [id, setId] = useState(''), [result, setResult] = useState(''), [qr, setQr] = useState(null)
  const reload = () => api.visitors().then(setList).catch(e => setResult(e.message))
  useEffect(() => { reload() }, [])
  const register = async e => { e.preventDefault(); const v = { ...f, id:'V-'+Date.now().toString().slice(-6), checkIn:null }
    await api.saveVisitor(v); setQr({ id:v.id, url:await QRCode.toDataURL(v.id, { width:220 }) }); setF({ name:'', purpose:'', until:'' }); reload() }
  const verify = async code => {
    const v = list.find(x => x.id === code.trim())
    if (!v) return setResult('Invalid: no visitor with this ID')
    if (new Date(v.until) < new Date()) return setResult(`Expired pass: ${v.name}`)
    await api.saveVisitor({ ...v, checkIn:new Date().toISOString() }); setResult(`Verified: ${v.name} checked in`); reload()
  }
  const scan = async file => { const img = await createImageBitmap(file), c = document.createElement('canvas'); c.width = img.width; c.height = img.height
    const g = c.getContext('2d'); g.drawImage(img,0,0); const code = jsQR(g.getImageData(0,0,c.width,c.height).data, c.width, c.height)
    code ? verify(code.data) : setResult('No QR code found in this image') }
  const vid = useRef(), stream = useRef(), [scanning, setScanning] = useState(false)
  const stopScan = () => { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; setScanning(false) }
  useEffect(() => () => stream.current?.getTracks().forEach(t => t.stop()), [])
  const scanCamera = async () => { try { stream.current = await navigator.mediaDevices.getUserMedia({ video:true }); vid.current.srcObject = stream.current; await vid.current.play(); setScanning(true)
    const c = document.createElement('canvas'), g = c.getContext('2d')
    const tick = () => { if (!stream.current) return; const x = vid.current
      if (x?.videoWidth) { c.width = x.videoWidth; c.height = x.videoHeight; g.drawImage(x,0,0); const code = jsQR(g.getImageData(0,0,c.width,c.height).data, c.width, c.height); if (code) { stopScan(); return verify(code.data) } }
      requestAnimationFrame(tick) }; tick() } catch (e) { setResult('Camera failed: ' + e.message) } }
  return <><h1 className="text-4xl mb-3">Visitors</h1>
    <div className="mb-3"><button className="btn" onClick={scanning ? stopScan : scanCamera}>{scanning ? 'Stop scanning' : 'Scan QR with camera'}</button><video ref={vid} muted playsInline className={scanning ? 'w-72 rounded mt-2' : 'hidden'}/></div>
    <form onSubmit={register} className="card flex flex-wrap gap-2 mb-3">
      <input className="inp" required placeholder="Visitor name" value={f.name} onChange={e => setF({ ...f, name:e.target.value })}/>
      <input className="inp" required placeholder="Purpose" value={f.purpose} onChange={e => setF({ ...f, purpose:e.target.value })}/>
      <input className="inp" required type="datetime-local" value={f.until} onChange={e => setF({ ...f, until:e.target.value })}/>
      <button className="btn">Register visitor</button></form>
    {qr && <div className="mb-3"><img src={qr.url} alt={qr.id}/><a className="underline" href={qr.url} download={qr.id+'.png'}>Download QR for {qr.id}</a></div>}
    <div className="card flex flex-wrap gap-2 items-center"><input className="inp" placeholder="Visitor ID" value={id} onChange={e => setId(e.target.value)}/>
      <button className="btn" onClick={() => verify(id)}>Verify ID</button><label className="text-sm">Or scan a QR image <input type="file" accept="image/*" onChange={e => e.target.files[0] && scan(e.target.files[0])}/></label><b>{result}</b></div>
    {list.map(v => <p key={v.id} className="card mt-2">{v.id}, {v.name}, {v.purpose}. {v.checkIn ? 'Checked in '+new Date(v.checkIn).toLocaleString() : 'Not checked in'}</p>)}</>
}

export function Incidents() {
  const [list, setList] = useState([]), [q, setQ] = useState(''), [type, setType] = useState(''), [day, setDay] = useState('')
  useEffect(() => { api.alerts().then(a => setList(a.filter(x => x.status==='Confirmed'))) }, [])
  const exportCsv = () => { const q = v => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replaceAll('"','""')}"`
    const rows = [['ID','Type','Camera','Time','Reviewer','Remarks'], ...list.map(a => [a.id,a.type,a.camera,a.time,a.reviewer,a.remarks])]
    const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([rows.map(r => r.map(q).join(',')).join('\n')], { type:'text/csv' })); l.download = 'incidents.csv'; l.click() }
  const types = [...new Set(list.map(a => a.type))]
  return <><h1 className="text-4xl mb-3">Incidents</h1><button className="btn" disabled={!list.length} onClick={exportCsv}>Export CSV</button>
    {!list.length && <p className="mt-3">No incidents yet. Confirm an alert to create one.</p>}
    {types.map(t => { const n = list.filter(a => a.type===t).length; return <div key={t} className="mt-3 text-sm">{t}: {n}<div className="h-2 rounded bg-amber-400" style={{ width:`${n/list.length*100}%` }}/></div> })}
    <input className="inp block mt-3 w-full" placeholder="Search incidents by type, camera, reviewer or remarks" value={q} onChange={e => setQ(e.target.value)}/>
    <div className="flex gap-2 mt-2"><select className="inp" value={type} onChange={e => setType(e.target.value)}><option value="">All types</option>{types.map(t => <option key={t}>{t}</option>)}</select><input type="date" className="inp" value={day} onChange={e => setDay(e.target.value)}/></div>
    {list.filter(a => (!type || a.type===type) && (!day || a.time.slice(0,10)===day)).filter(a => `${a.id} ${a.type} ${a.camera} ${a.reviewer} ${a.remarks}`.toLowerCase().includes(q.toLowerCase())).map(a => <p key={a.id} className="card mt-2">{a.id}, {a.type}, {a.camera}. {new Date(a.time).toLocaleString()}. Reviewed by {a.reviewer}. Decision: {a.status}. {a.remarks}</p>)}</>
}
