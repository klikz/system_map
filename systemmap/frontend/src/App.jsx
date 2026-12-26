import { useEffect, useState } from 'react'
import { api } from './api'
import Login from './Login'
import MapPage from './MapPage'
import HistoryPage from './HistoryPage'
import UsersPage from './UsersPage'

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

  return (
    <>
      <div className="top">
        <span className="lg">◈ TIZIMLAR XARITASI</span>
        <nav>
          <a className={tab === 'map' ? 'on' : ''} onClick={() => setTab('map')}>Xarita</a>
          <a className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>Tarix</a>
          {me.role === 'admin' &&
            <a className={tab === 'users' ? 'on' : ''} onClick={() => setTab('users')}>Foydalanuvchilar</a>}
        </nav>
        <span className="who">
          <span className={'badge ' + me.role}>{me.username} · {me.role}</span>
          <button className="btn btn-sm" onClick={logout}>Chiqish</button>
        </span>
      </div>
      {tab === 'map' && <MapPage me={me} />}
      {tab === 'history' && <HistoryPage />}
      {tab === 'users' && me.role === 'admin' && <UsersPage me={me} />}
    </>
  )
}