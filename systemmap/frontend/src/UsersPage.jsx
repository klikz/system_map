import { useEffect, useState } from 'react'
import { api } from './api'

export default function UsersPage({ me }) {
  const [users, setUsers] = useState([])
  const [f, setF] = useState({ username: '', password: '', role: 'viewer' })
  const [err, setErr] = useState('')

  function reload() { api.users().then(setUsers).catch(e => setErr(e.message)) }
  useEffect(reload, [])

  async function add() {
    setErr('')
    try { await api.createUser(f); setF({ username: '', password: '', role: 'viewer' }); reload() }
    catch (e) { setErr(e.message) }
  }

  async function setRole(u, role) {
    try { await api.updateUser(u.id, { role }); reload() } catch (e) { setErr(e.message) }
  }

  async function resetPass(u) {
    const p = prompt(u.username + ' uchun yangi parol (kamida 6 belgi):')
    if (!p) return
    try { await api.updateUser(u.id, { password: p }); alert('Parol uzgartirildi') }
    catch (e) { setErr(e.message) }
  }

  async function del(u) {
    if (!confirm(u.username + ' o\'chirilsinmi?')) return
    try { await api.deleteUser(u.id); reload() } catch (e) { setErr(e.message) }
  }

  return (
    <div className="page">
      <h2>👥 Foydalanuvchilar</h2>
      {err && <div className="err" style={{ marginBottom: 10 }}>{err}</div>}
      <table>
        <thead><tr><th>Login</th><th>Rol</th><th>Amallar</th></tr></thead>
        <tbody>
          {users.map(u => (
            <tr key={u.id}>
              <td>{u.username} {u.id === me.id && <span className="badge admin">siz</span>}</td>
              <td>
                <select value={u.role} onChange={e => setRole(u, e.target.value)} style={{ width: 110 }}>
                  <option value="viewer">viewer</option>
                  <option value="admin">admin</option>
                </select>
              </td>
              <td style={{ display: 'flex', gap: 6 }}>
                <button className="btn btn-sm" onClick={() => resetPass(u)}>Parol uzlash</button>
                {u.id !== me.id && <button className="btn btn-danger btn-sm" onClick={() => del(u)}>🗑</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3 style={{ margin: '22px 0 6px', fontSize: 14 }}>Yangi foydalanuvchi</h3>
      <div style={{ display: 'flex', gap: 8, maxWidth: 560 }}>
        <input placeholder="login" value={f.username} onChange={e => setF({ ...f, username: e.target.value })} />
        <input type="password" placeholder="parol (≥6)" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} />
        <select value={f.role} onChange={e => setF({ ...f, role: e.target.value })} style={{ width: 110 }}>
          <option value="viewer">viewer</option>
          <option value="admin">admin</option>
        </select>
        <button className="btn btn-accent" disabled={!f.username || f.password.length < 6} onClick={add}>+ Qo'shish</button>
      </div>
    </div>
  )
}