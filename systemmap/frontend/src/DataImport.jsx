import { useState } from 'react'
import { api } from './api'

const TYPES = [
  { id: 'mysql', label: 'MySQL', fields: ['host', 'port', 'user', 'password', 'db'] },
  { id: 'postgres', label: 'PostgreSQL', fields: ['host', 'port', 'user', 'password', 'db'] },
  { id: 'odata', label: 'OData (1C)', fields: ['url'] },
]

const LABELS = {
  host: 'Host', port: 'Port', user: 'Login', password: 'Parol', db: 'Database', url: 'OData URL',
}

export default function DataImport({ systems, onClose, onDone }) {
  const [type, setType] = useState('mysql')
  const [f, setF] = useState({ host: '', port: '', user: '', password: '', db: '', url: '' })
  const [tables, setTables] = useState(null)
  const [selected, setSelected] = useState({})
  const [sysMode, setSysMode] = useState('new') // new | existing
  const [sysId, setSysId] = useState('')
  const [sysName, setSysName] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const fields = TYPES.find(t => t.id === type).fields

  async function check() {
    setBusy(true); setErr(''); setTables(null)
    try {
      let r
      if (type === 'mysql') r = await api.introspectMySQL(f)
      else if (type === 'postgres') r = await api.introspectPostgres(f)
      else r = await api.introspectOData(f)
      setTables(r.tables || [])
      const sel = {}
      ;(r.tables || []).forEach(t => { sel[t.name] = true })
      setSelected(sel)
    } catch (e) { setErr(e.message) }
    finally { setBusy(false) }
  }

  async function doImport() {
    const chosen = (tables || []).filter(t => selected[t.name])
    if (!chosen.length) { setErr('Kamida bitta jadval tanlang'); return }
    setBusy(true); setErr('')
    try {
      const body = { tables: chosen }
      if (sysMode === 'existing') body.system_id = +sysId
      else body.system_name = sysName || 'Ma\'lumot ombori'
      const r = await api.introspectImport(body)
      alert(`Import tugadi: ${r.created} ta ma'lumot joyi`)
      onDone()
    } catch (e) { setErr(e.message) }
    finally { setBusy(false) }
  }

  return (
    <div className="login-wrap" style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,.6)' }}>
      <div className="login-box" style={{ width: 480, maxHeight: '85vh', overflowY: 'auto' }}>
        <h1>⬇ Ma'lumot ombori import</h1>
        <div className="sub">MySQL / PostgreSQL / OData (1C) — jadvallar va ustunlarni avtomatik olish</div>

        <div style={{ display: 'flex', gap: 6, margin: '10px 0' }}>
          {TYPES.map(t => (
            <button key={t.id} className={'btn btn-sm' + (type === t.id ? ' btn-accent' : '')}
              onClick={() => { setType(t.id); setTables(null) }}>{t.label}</button>
          ))}
        </div>

        {fields.map(k => (
          <div key={k}>
            <label>{LABELS[k]}</label>
            <input type={k === 'password' ? 'password' : 'text'} value={f[k]}
              onChange={e => setF({ ...f, [k]: e.target.value })} />
          </div>
        ))}

        {err && <div className="err">{err}</div>}

        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          <button className="btn" disabled={busy} onClick={check}>
            {busy ? 'Kutilmoqda…' : '🔍 Jadvallarni tekshirish'}
          </button>
        </div>

        {tables && (
          <>
            <div style={{ margin: '14px 0 6px' }}>
              <label>Sistem</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className={'btn btn-sm' + (sysMode === 'new' ? ' btn-accent' : '')} onClick={() => setSysMode('new')}>Yangi</button>
                <button className={'btn btn-sm' + (sysMode === 'existing' ? ' btn-accent' : '')} onClick={() => setSysMode('existing')}>Mavjud</button>
              </div>
              {sysMode === 'new'
                ? <input style={{ marginTop: 6 }} placeholder="Yangi sistem nomi" value={sysName} onChange={e => setSysName(e.target.value)} />
                : <select style={{ marginTop: 6 }} value={sysId} onChange={e => setSysId(e.target.value)}>
                    <option value="">— tanlang —</option>
                    {systems.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>}
            </div>

            <b style={{ fontSize: 13 }}>{tables.length} ta jadval topildi</b>
            <div style={{ maxHeight: 220, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 8, padding: 8, marginTop: 6 }}>
              {tables.map(t => (
                <label key={t.name} style={{ display: 'flex', gap: 8, alignItems: 'center', textTransform: 'none', letterSpacing: 0, color: 'var(--text)', fontSize: 12, margin: '4px 0', cursor: 'pointer' }}>
                  <input type="checkbox" style={{ width: 'auto' }} checked={!!selected[t.name]}
                    onChange={e => setSelected({ ...selected, [t.name]: e.target.checked })} />
                  <b>{t.name}</b>
                  {t.columns?.length > 0 && <span style={{ color: 'var(--muted)' }}>({t.columns.length} ustun)</span>}
                </label>
              ))}
            </div>

            <button className="btn btn-accent" style={{ width: '100%', marginTop: 12 }} disabled={busy} onClick={doImport}>
              ⬇ Tanlanganlarni import qilish
            </button>
          </>
        )}

        <button className="btn btn-sm" style={{ marginTop: 12, width: '100%' }} onClick={onClose}>Yopish</button>
      </div>
    </div>
  )
}