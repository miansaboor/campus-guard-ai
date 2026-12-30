import axios from 'axios'
const URL = import.meta.env.VITE_API_URL
export const DEMO = !URL
const http = axios.create({ baseURL: URL, withCredentials: true })
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v))
const seed = [
  { id:'A-001', type:'Weapon', camera:'Main Gate', severity:'Critical', time:'2026-12-23T09:12:00', status:'Pending' },
  { id:'A-002', type:'Restricted Intrusion', camera:'Server Room', severity:'Warning', time:'2026-12-23T08:40:00', status:'Pending' },
  { id:'A-003', type:'Possible Fight', camera:'Parking', severity:'Critical', time:'2026-12-22T15:05:00', status:'Pending' },
]
export const api = {
  async login(email, password) {
    if (!DEMO) return (await http.post('/auth/login', { email, password })).data
    const u = load('users', []).find(x => x.email === email)
    const role = u ? u.status === 'Active' && (u.role === 'Administrator' ? 'admin' : 'staff') : { 'admin@demo.test':'admin', 'staff@demo.test':'staff' }[email]
    if (!role || password !== 'demo123') throw new Error('Invalid email or password')
    return { email, role }
  },
  logout: async () => { if (!DEMO) await http.post('/auth/logout') },
  alerts: async () => DEMO ? load('alerts', seed) : (await http.get('/alerts')).data,
  async review(id, body) {
    if (!DEMO) return http.patch(`/alerts/${id}/review`, body)
    save('alerts', load('alerts', seed).map(a => a.id === id ? { ...a, ...body, reviewedAt: new Date().toISOString() } : a))
  },
  async deleteAlerts(ids) { if (!DEMO) { for (const id of ids) await http.delete(`/alerts/${id}`); return } save('alerts', load('alerts', seed).filter(a => !ids.includes(a.id))) },
  async addAlert(a) { if (!DEMO) return http.post('/alerts', a); save('alerts', [{ ...a, id:'A-'+Date.now().toString().slice(-6), time:new Date().toISOString(), status:'Pending' }, ...load('alerts', seed)].slice(0,40)) },
  visitors: async () => DEMO ? load('visitors', []) : (await http.get('/visitors')).data,
  async saveVisitor(v) { if (!DEMO) return http.put(`/visitors/${v.id}`, v); save('visitors', [v, ...load('visitors', []).filter(x => x.id !== v.id)]) },
  zones: async () => DEMO ? load('zones', []) : (await http.get('/zones')).data,
  async saveZone(z) { if (!DEMO) return http.put(`/zones/${z.id}`, z); save('zones', [...load('zones', []).filter(x => x.id !== z.id), z]) },
  async deleteZone(id) { if (!DEMO) return http.delete(`/zones/${id}`); save('zones', load('zones', []).filter(x => x.id !== id)) },
}
