import { useEffect, useState } from 'react'
import { api } from './api'

export default function ReportPage() {
  const [data, setData] = useState(null)

  useEffect(() => {
    Promise.all([api.systems(), api.stores(), api.connections()])
      .then(([systems, stores, conns]) => setData({ systems, stores, conns }))
      .catch(() => {})
  }, [])

  if (!data) return <div className="page">Yuklanmoqda…</div>

  const sysName = id => data.systems.find(s => s.id === id)?.name || '?'
  const storeName = id => id ? (data.stores.find(st => st.id === id)?.name || '—') : 'tizim darajasi'
  const today = new Date().toLocaleDateString('uz-UZ')

  return (
    <div className="page report-wrap">
      <div className="no-print" style={{ marginBottom: 14, display: 'flex', gap: 8 }}>
        <button className="btn btn-accent" onClick={() => window.print()}>🖨 Chop etish / PDF saqlash</button>
        <span style={{ color: 'var(--muted)', fontSize: 12, alignSelf: 'center' }}>
          Brauzer dialogida "PDF" ni tanlang
        </span>
      </div>

      <div className="report">
        <h1>Tizimlar Xaritasi — Integratsiyalar hisoboti</h1>
        <div className="rdate">Sana: {today}</div>

        <h2>1. Tizimlar ({data.systems.length})</h2>
        <table>
          <thead><tr><th>#</th><th>Nomi</th><th>Turi</th><th>Ma'lumot joylari</th><th>Tavsif</th></tr></thead>
          <tbody>
            {data.systems.map((s, i) => (
              <tr key={s.id}>
                <td>{i + 1}</td>
                <td><b>{s.name}</b></td>
                <td>{s.kind}</td>
                <td>{data.stores.filter(st => st.system_id === s.id).length}</td>
                <td>{s.description || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2>2. Ma'lumot joylari ({data.stores.length})</h2>
        <table>
          <thead><tr><th>#</th><th>Tizim</th><th>Nomi</th><th>Turi</th><th>Texnik ref</th></tr></thead>
          <tbody>
            {data.stores.map((st, i) => (
              <tr key={st.id}>
                <td>{i + 1}</td>
                <td>{sysName(st.system_id)}</td>
                <td><b>{st.name}</b></td>
                <td>{st.kind}</td>
                <td>{st.ref || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2>3. Bog'liqliklar ({data.conns.length})</h2>
        <table>
          <thead><tr><th>#</th><th>Manba</th><th>Manzil</th><th>Nomi</th><th>Protokol</th><th>Format</th><th>Jadval</th><th>Transformatsiya</th></tr></thead>
          <tbody>
            {data.conns.map((c, i) => (
              <tr key={c.id}>
                <td>{i + 1}</td>
                <td>{sysName(c.from_system_id)}{c.from_store_id ? ' → ' + storeName(c.from_store_id) : ''}</td>
                <td>{sysName(c.to_system_id)}{c.to_store_id ? ' → ' + storeName(c.to_store_id) : ''}</td>
                <td><b>{c.label || '—'}</b></td>
                <td>{c.protocol || '—'}</td>
                <td>{c.format || '—'}</td>
                <td>{c.schedule || '—'}</td>
                <td>{c.transform || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="rfoot">Tizimlar Xaritasi — avtomatik shakllantirilgan</div>
      </div>
    </div>
  )
}