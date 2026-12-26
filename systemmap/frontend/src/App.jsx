import { useEffect, useState } from 'react'
import { api } from './api'
import Login from './Login'
import MapV2 from './v2/MapV2'
import HistoryPage from './HistoryPage'
import UsersPage from './UsersPage'
import ReportPage from './ReportPage'

export default function App() {
  const [me, setMe] = useState(undefined) // undefined = yuklanmoqda
  const [tab, setTab] = useState('map')

  useEffect(() => {
    api.me().then(setMe).catch(() => setMe(null))
  }, [])

  if (me === undefined) return null
  if (me === null) return <Login onLogin={setMe} />

  async function logout() {
    await api.logout().catch(() => {})
    setMe(null)
    setTab('map')
  }

  async function doBackup() {
    try {
      const r = await api.backup()
      alert('Zaxira yaratildi: ' + r.file)
    } catch (e) { alert(e.message) }
  }

  async function doReset() {
    if (!confirm('Barcha joylashuvlar (tizim va bloklar) default holatga qaytarilsinmi?')) return
    try {
      await api.layoutReset()
      window.dispatchEvent(new Event('sysmap-layout-reset'))
    } catch (e) { alert(e.message) }
  }

  return (
    <>
      {me.must_change && <ChangePasswordModal me={me} onDone={() => api.me().then(setMe).catch(() => {})} />}
      <div className="top">
        <span className="lg">◈ TIZIMLAR XARITASI</span>
        <nav>
          <a className={tab === 'map' ? 'on' : ''} onClick={() => setTab('map')}>Xarita</a>
          <a className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>Tarix</a>
          <a className={tab === 'report' ? 'on' : ''} onClick={() => setTab('report')}>Hisobot</a>
          {me.role === 'admin' &&
            <a className={tab === 'users' ? 'on' : ''} onClick={() => setTab('users')}>Foydalanuvchilar</a>}
        </nav>
        <span className="who">
          {me.role === 'admin' && <button className="btn btn-sm" onClick={doReset} title="Barcha joylashuvlarni defaultga qaytarish">🔄 Reset</button>}
          {me.role === 'admin' && <button className="btn btn-sm" onClick={doBackup}>💾 Zaxira</button>}
          <span className={'badge ' + me.role}>{me.username} · {me.role}</span>
          <button className="btn btn-sm" onClick={logout}>Chiqish</button>
        </span>
      </div>
      {tab === 'map' && <MapV2 me={me} />}
      {tab === 'history' && <HistoryPage />}
      {tab === 'report' && <ReportPage />}
      {tab === 'users' && me.role === 'admin' && <UsersPage me={me} />}
    </>
  )
}

// Majburiy parol uzlash oynasi (must_change)
function ChangePasswordModal({ me, onDone }) {
  const [oldP, setOldP] = useState('')
  const [newP, setNewP] = useState('')
  const [newP2, setNewP2] = useState('')
  const [err, setErr] = useState('')

  async function submit(e) {
    e.preventDefault()
    if (newP !== newP2) { setErr('Yangi parollar mos emas'); return }
    try {
      await api.changePassword(oldP, newP)
      onDone()
    } catch (ex) { setErr(ex.message) }
  }

  return (
    <div className="login-wrap" style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,.6)' }}>
      <form className="login-box" onSubmit={submit}>
        <h1>🔐 Parolni uzlash majburiy</h1>
        <div className="sub">{me.username} — standart parol hali uzgartirilmagan</div>
        <label>Eski parol</label>
        <input type="password" value={oldP} onChange={e => setOldP(e.target.value)} autoFocus />
        <label>Yangi parol (≥6 belgi)</label>
        <input type="password" value={newP} onChange={e => setNewP(e.target.value)} />
        <label>Yangi parolni takrorlang</label>
        <input type="password" value={newP2} onChange={e => setNewP2(e.target.value)} />
        {err && <div className="err">{err}</div>}
        <div style={{ marginTop: 18 }}>
          <button className="btn btn-accent" style={{ width: '100%' }} disabled={!oldP || newP.length < 6}>
            Uzlash va davom etish
          </button>
        </div>
      </form>
    </div>
  )
}