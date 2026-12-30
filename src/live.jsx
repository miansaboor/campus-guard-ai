import React, { useEffect, useRef, useState } from 'react'
import { api } from './api'
import { read, modules } from './store'

const inside = (p, poly) => poly.reduce((hit, a, i) => { const b = poly[(i+1)%poly.length]
  return (a.y>p.y)!==(b.y>p.y) && p.x < (b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x ? !hit : hit }, false)

export default function Live() {
  const video = useRef(), canvas = useRef(), last = useRef({}), audio = useRef(), full = useRef(false), prev = useRef([]), shake = useRef(0), tracks = useRef([]), nextId = useRef(1), box = useRef(), cam = useRef('Live Camera'), person = useRef(null)
  const [cams, setCams] = useState(() => read('cameras', ['Main Gate','Server Room','Parking'].map((n,i) => ({ id:i+1, name:n, location:n, source:'Recorded Video', status:'Not Connected' }))))
  const [devices, setDevices] = useState([]), [nc, setNc] = useState({ name:'', device:'' }), [current, setCurrent] = useState('Live Camera')
  const admin = JSON.parse(sessionStorage.getItem('user'))?.role === 'admin'
  const store = n => { localStorage.setItem('cameras', JSON.stringify(n)); setCams(n) }
  const find = async () => { try { const s = await navigator.mediaDevices.getUserMedia({ video:true }); setDevices((await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind==='videoinput')); s.getTracks().forEach(t => t.stop()) } catch (e) { setStatus('Camera access failed: ' + e.message) } }
  const add = e => { e.preventDefault(); const name = nc.name.trim(); if (!name || name==='Live Camera' || cams.some(c => c.name===name)) return setStatus('Enter a new, unique camera name'); store([...cams, { id:Date.now(), name, location:name, deviceId:nc.device, source:nc.device?'Webcam':'Recorded Video', status:'Not Connected' }]); setNc({ name:'', device:'' }) }
  const [status, setStatus] = useState('Start the webcam or choose a video file'), [on, setOn] = useState(false), [log, setLog] = useState([])
  const [restricted, setRestricted] = useState(false), [extra, setExtra] = useState('Cigarette/gun model: starts with the camera')
  const alarm = () => { const a = audio.current; if (!a || read('prefs', { sound:true }).sound === false) return; [0,.35,.7].forEach(t => { const o = a.createOscillator(), g = a.createGain(); o.type='square'; o.frequency.value=880; g.gain.value=.15; o.connect(g).connect(a.destination); o.start(a.currentTime+t); o.stop(a.currentTime+t+.22) }) }
  const raise = async (type, severity, score, shot) => {
    if (Date.now() - (last.current[type] || 0) < 20000) return
    last.current[type] = Date.now(); alarm()
    await api.addAlert({ type, severity, camera:cam.current, confidence:score, snapshot:shot })
    setLog(l => [`${new Date().toLocaleTimeString()} ${type}`, ...l])
  }
  const grab = overlay => { const v = video.current, s = document.createElement('canvas'); s.width = 480; s.height = 480*v.videoHeight/v.videoWidth
    const g = s.getContext('2d'); g.drawImage(v,0,0,s.width,s.height); if (overlay) g.drawImage(canvas.current,0,0,s.width,s.height); return s.toDataURL('image/jpeg', .6) }
  useEffect(() => {
    if (!on) return
    const w = new Worker(new URL('./heavy.worker.js', import.meta.url), { type:'module' })
    let timer, shot, zoom = false
    const send = () => { const v = video.current; if (v.readyState < 2) return void (timer = setTimeout(send, 500)); shot = grab()
      zoom = !zoom; const p = person.current; let img = shot
      if (zoom && p) { const [x,y,bw,bh] = p, sx = Math.max(0, x-bw*.15), sy = Math.max(0, y), sw = Math.min(v.videoWidth-sx, bw*1.3), sh = Math.min(v.videoHeight-sy, bh*.6)
        const c = document.createElement('canvas'); c.width = 768; c.height = 768*sh/sw; c.getContext('2d').drawImage(v, sx,sy,sw,sh, 0,0,c.width,c.height); img = c.toDataURL('image/jpeg', .9) }
      w.postMessage(img) }
    w.onmessage = ({ data }) => {
      if (data.error) return setExtra('Cigarette/gun model failed: ' + data.error)
      const best = Math.max(0, ...data.found.filter(d => /cigarette|vape|smoke/.test(d.label) || d.score >= .12).filter(d => /cigarette|vape|smoke/.test(d.label)).map(d => d.score))
      setExtra(`Cigarette/gun model running (experimental). Last check: smoke/cigarette score ${Math.round(best*100)}%, alert at 8%`)
      data.found.filter(d => modules()[/cigarette|vape|smoke/.test(d.label)?'smoke':'weapon'].on).forEach(d => d.label==='smoke' ? (d.score >= .08 && raise('Possible Smoke','Warning',d.score,shot)) : /cigarette|vape/.test(d.label) ? d.score >= .08 && raise('Possible Cigarette/Vape','Warning',d.score,shot) : raise('Possible Gun','Critical',d.score,shot))
      timer = setTimeout(send, 1000)
    }
    setExtra('Downloading cigarette/gun model, first time takes a few minutes…'); send()
    return () => { clearTimeout(timer); w.terminate() }
  }, [on])
  const stop = () => { const v = video.current; if (!v) return; v.srcObject?.getTracks().forEach(t => t.stop()); v.srcObject = null; v.pause(); v.removeAttribute('src'); person.current = null; sessionStorage.removeItem('persons'); canvas.current.getContext('2d').clearRect(0,0,canvas.current.width,canvas.current.height); setOn(false) }
  const start = async (file, c) => {
    stop(); cam.current = c?.name || 'Live Camera'; setCurrent(cam.current); last.current = {}
    audio.current ??= new AudioContext(); audio.current.resume()
    try {
      if (file) video.current.src = URL.createObjectURL(file)
      else video.current.srcObject = await navigator.mediaDevices.getUserMedia({ video: c?.deviceId ? { deviceId:{ exact:c.deviceId } } : true })
      await video.current.play(); setOn(true)
    } catch (e) { setStatus('Could not open the video: ' + e.message) }
  }
  useEffect(() => () => sessionStorage.removeItem('persons'), [])
  useEffect(() => () => video.current?.srcObject?.getTracks().forEach(t => t.stop()), [])
  useEffect(() => {
    if (!on) return
    let alive = true
    ;(async () => {
      try {
        setStatus('Loading AI model (needs internet the first time)…')
        await import('@tensorflow/tfjs')
        const model = await (await import('@tensorflow-models/coco-ssd')).load()
        while (alive) {
          const zones = (await api.zones()).filter(z => z.active && z.camera===cam.current)
          if (full.current) zones.push({ points:[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}] })
          const v = video.current, c = canvas.current
          if (v.readyState < 2 || v.paused) { await new Promise(r => setTimeout(r, 300)); continue }
          const found = (await model.detect(v)).filter(d => ['person','knife','scissors','baseball bat'].includes(d.class) && d.score*100 >= modules()[d.class==='person'?'person':'weapon'].min && modules()[d.class==='person'?'person':'weapon'].on)
          if (!alive) break
          const w = c.width = v.videoWidth, h = c.height = v.videoHeight, g = c.getContext('2d'), events = []
          const mods = modules(), before = tracks.current, used = new Set(); tracks.current = []
          g.lineWidth = 3; g.font = '20px sans-serif'
          zones.forEach(z => { g.strokeStyle = '#ffb454'; g.beginPath(); z.points.forEach(p => g.lineTo(p.x*w, p.y*h)); g.closePath(); g.stroke() })
          found.forEach(d => {
            const [x,y,bw,bh] = d.bbox, feet = { x:(x+bw/2)/w, y:Math.min((y+bh)/h, .99) }
            let tag = ''
            if (d.class==='person') { const near = before.find(t => !used.has(t.id) && Math.hypot(t.x-feet.x, t.y-feet.y) < .15), id = near ? near.id : nextId.current++; used.add(id); tracks.current.push({ id, ...feet }); tag = ` #${id}` }
            const intruder = mods.zone.on && d.score*100 >= mods.zone.min && d.class==='person' && zones.some(z => inside(feet, z.points))
            g.strokeStyle = g.fillStyle = intruder || d.class==='knife' ? '#ff5d5d' : '#5ee0b0'
            g.strokeRect(x,y,bw,bh); g.fillText(`${d.class}${tag} ${Math.round(d.score*100)}%`, x+4, y+22)
            if (d.class!=='person') events.push([`Possible Weapon (${d.class})`,'Critical',d.score])
            else events.push(['Person Detected','Warning',d.score])
            if (intruder) events.push(['Restricted Intrusion','Warning',d.score])
          })
          setStatus(`Monitoring: ${found.filter(d => d.class==='person').length} person(s) in view`)
          const people = found.filter(d => d.class==='person').map(d => ({ x:d.bbox[0]+d.bbox[2]/2, y:d.bbox[1]+d.bbox[3]/2, w:d.bbox[2] }))
          const close = people.some((p,i) => people.some((q,j) => j>i && Math.abs(p.x-q.x) < (p.w+q.w)/2))
          const fast = people.some(p => prev.current.length && Math.min(...prev.current.map(q => Math.hypot(p.x-q.x, p.y-q.y))) > w*.06)
          shake.current = close && fast ? shake.current+1 : Math.max(0, shake.current-1); prev.current = people
          sessionStorage.setItem('persons', people.length)
          person.current = found.filter(d => d.class==='person').sort((a,b) => b.bbox[2]*b.bbox[3]-a.bbox[2]*a.bbox[3])[0]?.bbox || null
          if (mods.fight.on && shake.current >= 3) events.push(['Possible Fight','Critical',0.5])
          if (events.length) { const shot = grab(true); for (const [type, severity, score] of events) await raise(type, severity, score, shot) }
          await new Promise(r => setTimeout(r, 200))
        }
      } catch (e) { if (alive) setStatus('Detection error: ' + e.message) }
    })()
    return () => { alive = false }
  }, [on])
  return <><h1 className="text-4xl mb-3">Live monitoring</h1>
    <div className="flex flex-wrap gap-2 mb-3"><button className="btn" onClick={() => start()}>Start webcam</button>
      <label className="btn">Open video file<input type="file" accept="video/*" hidden onChange={e => e.target.files[0] && start(e.target.files[0])}/></label>
      <button className="btn" onClick={() => { stop(); setStatus('Stopped') }}>Stop</button>
      <button className="btn" onClick={() => box.current.requestFullscreen()}>Full screen</button></div>
    <label className="block mb-2"><input type="checkbox" checked={restricted} onChange={e => { setRestricted(e.target.checked); full.current = e.target.checked }}/> Treat the whole screen as a restricted area</label>
    <p className="text-sm">{status}</p><p className="text-sm text-slate-400 mb-2">{extra}</p>
    <div ref={box} className="relative max-w-3xl"><video ref={video} muted playsInline loop className="w-full rounded-xl bg-black"/><canvas ref={canvas} className="absolute inset-0 w-full h-full pointer-events-none"/></div>
    <p className="text-sm mt-2">Active source: {on ? current : 'none'}</p>
    <div className="grid sm:grid-cols-3 gap-3 mt-3">{cams.map(c => <div key={c.id} className="card flex flex-col gap-2"><b>{c.name}</b><p className="text-sm text-amber-400">{on && current===c.name ? 'Running' : c.deviceId ? 'Device saved' : 'No device. Play a recorded video as demo.'}</p>
      {c.deviceId ? <button className="btn" onClick={() => start(null, c)}>Start camera</button> : <label className="btn">Play video (demo)<input type="file" accept="video/*" hidden onChange={e => e.target.files[0] && start(e.target.files[0], c)}/></label>}
      {admin && <button className="underline text-sm" onClick={() => confirm(`Remove ${c.name}?`) && (current===c.name && stop(), store(cams.filter(x => x.id!==c.id)))}>Remove</button>}</div>)}</div>
    {admin && <form onSubmit={add} className="card mt-3 flex flex-wrap gap-2"><h2 className="text-xl w-full">Add camera</h2><input className="inp" required placeholder="Camera name" value={nc.name} onChange={e => setNc({ ...nc, name:e.target.value })}/>
      <select className="inp" value={nc.device} onChange={e => setNc({ ...nc, device:e.target.value })}><option value="">Demo (recorded video)</option>{devices.map((d,i) => <option key={d.deviceId} value={d.deviceId}>{d.label || 'Camera '+(i+1)}</option>)}</select>
      <button type="button" className="btn" onClick={find}>Find devices</button><button className="btn">Add camera</button></form>}
    {log.map((l,i) => <p key={i} className="text-sm text-amber-400 mt-1">ALARM: {l}</p>)}</>
}
