import { useState } from 'react'
import { api } from './api'

export default function Login({ onLogin }) {
  const [u, setU] = useState('')
  const [p, setP] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setErr('')
    try {
      const me = await api.login(u, p)
      onLogin(me)
    } catch (ex) {
      setErr(ex.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-wrap">
      <form className="login-box" onSubmit={submit}>
        <h1>◈ Tizimlar Xaritasi</h1>
        <div className="sub">Tizimlar orasidagi ma'lumot almashinuv xaritasi</div>
        <label>Login</label>
        <input value={u} onChange={e => setU(e.target.value)} autoFocus autoComplete="username" />
        <label>Parol</label>
        <input type="password" value={p} onChange={e => setP(e.target.value)} autoComplete="current-password" />
        {err && <div className="err">{err}</div>}
        <div style={{ marginTop: 18 }}>
          <button className="btn btn-accent" style={{ width: '100%' }} disabled={busy}>
            {busy ? 'Kirilmoqda…' : 'Kirish'}
          </button>
        </div>
      </form>
    </div>
  )
}