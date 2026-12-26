import { useEffect, useState } from 'react'
import { api } from './api'

export default function HistoryPage() {
  const [audit, setAudit] = useState([])
  const [revs, setRevs] = useState([])
  const [tab, setTab] = useState('audit')

  function reload() {
    api.audit().then(setAudit).catch(() => {})
    api.revisions('').then(setRevs).catch(() => {})
  }
  useEffect(reload, [])

  async function restore(id) {
    try { await api.restore(id); reload() } catch (e) { alert(e.message) }
  }

  return (
    <div className="page">
      <h2>🕘 Tarix</h2>
      <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
        <button className={'btn btn-sm' + (tab === 'audit' ? ' btn-accent' : '')} onClick={() => setTab('audit')}>Audit log</button>
        <button className={'btn btn-sm' + (tab === 'revs' ? ' btn-accent' : '')} onClick={() => setTab('revs')}>Versiyalar</button>
      </div>

      {tab === 'audit' && (
        <table>
          <thead><tr><th>Vaqt</th><th>Foydalanuvchi</th><th>Amal</th><th>Obyekt</th><th>ID</th></tr></thead>
          <tbody>
            {audit.map(a => (
              <tr key={a.id}>
                <td>{a.created_at}</td><td>{a.user || '—'}</td>
                <td>{a.action}</td><td>{a.entity}</td><td>{a.entity_id}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {tab === 'revs' && (
        <table>
          <thead><tr><th>Vaqt</th><th>Foydalanuvchi</th><th>Obyekt</th><th>ID</th><th></th></tr></thead>
          <tbody>
            {revs.map(rv => (
              <tr key={rv.id}>
                <td>{rv.created_at}</td><td>{rv.user || '—'}</td>
                <td>{rv.entity}</td><td>{rv.entity_id}</td>
                <td><button className="btn btn-sm" onClick={() => restore(rv.id)}>↩ Qaytarish</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}