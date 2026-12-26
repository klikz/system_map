import { useEffect, useState } from 'react'
import { api } from './api'
import Login from './Login'
import MapV2 from './v2/MapV2'
import HistoryPage from './HistoryPage'
import UsersPage from './UsersPage'
import ReportPage from './ReportPage'
import { ConfirmDialog, Toasts, toast } from './ui'

export default function App() {
  const [me, setMe] = useState(undefined) // undefined = yuklanmoqda
  const [tab, setTab] = useState('map')
  const [confirmDlg, setConfirmDlg] = useState(null)

  useEffect(() => {
    api.me().then(setMe).catch(() => setMe(null))
  }, [])

  // Token muddati tugasa (api.js 401 golda) — login'ga qaytaramiz
  useEffect(() => {
    const h = () => { setMe(null); setTab('map') }
    window.addEventListener('sysmap-logout', h)
    return () => window.removeEventListener('sysmap-logout', h)
  }, [])

  if (me === undefined) return <div className="app-loading"><span className="spinner" /> Yuklanmoqda…</div>
  if (me === null) return <><Login onLogin={setMe} /><Toasts /></>

  async function logout() {
    await api.logout().catch(() => {})
    setMe(null)
    setTab('map')
  }

  async function doBackup() {
    try {
      const r = await api.backup()
      toast('Zaxira yaratildi: ' + r.file, 'ok')
    } catch (e) { toast(e.message, 'error') }
  }

  function doReset() {
    setConfirmDlg({
      title: '🔄 Joylashuvlarni reset',
      message: "Barcha joylashuvlar (tizim va bloklar) default holatga qaytarilsinmi?",
      onOk: async () => {
        setConfirmDlg(null)
        try {
          await api.layoutReset()
          window.dispatchEvent(new Event('sysmap-layout-reset'))
          toast('Joylashuvlar default holatga qaytarildi', 'ok')
        } catch (e) { toast(e.message, 'error') }
      },
    })
  }

  return (
    <>
      {me.must_change && <ChangePasswordModal me={me} onDone={() => api.me().then(setMe).catch(() => {})} />}
      <div className="top">
        <span className="lg">◈ TIZIMLAR XARITASI</span>
        <nav>
          <button className={'navbtn' + (tab === 'map' ? ' on' : '')} onClick={() => setTab('map')}>Xarita</button>
          <button className={'navbtn' + (tab === 'history' ? ' on' : '')} onClick={() => setTab('history')}>Tarix</button>
          <button className={'navbtn' + (tab === 'report' ? ' on' : '')} onClick={() => setTab('report')}>Hisobot</button>
          {me.role === 'admin' &&
            <button className={'navbtn' + (tab === 'users' ? ' on' : '')} onClick={() => setTab('users')}>Foydalanuvchilar</button>}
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

      {confirmDlg && <ConfirmDialog {...confirmDlg} onCancel={() => setConfirmDlg(null)} />}
      <Toasts />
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