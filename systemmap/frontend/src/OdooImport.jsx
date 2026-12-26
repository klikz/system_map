import { useState } from 'react'
import { api } from './api'

export default function OdooImport({ onClose, onDone }) {
  const [f, setF] = useState({ url: '', db: '', login: '', password: '', system_name: 'Odoo ERP' })
  const [models, setModels] = useState(null) // null = hali tekshirilmagan
  const [selected, setSelected] = useState({})
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function check() {
    setBusy(true); setErr('')
    try {
      const r = await api.odooCheck(f)
      setModels(r.models || [])
      const sel = {}
      ;(r.models || []).forEach(m => { sel[m.model] = true })
      setSelected(sel)
    } catch (e) { setErr(e.message) }
    finally { setBusy(false) }
  }

  async function doImport() {
    const chosen = Object.keys(selected).filter(k => selected[k])
    if (!chosen.length) { setErr('Kamida bitta model tanlang'); return }
    setBusy(true); setErr('')
    try {
      const r = await api.odooImport({ ...f, models: chosen })
      alert(`Import tugadi: ${r.created} ta ma'lumot joyi yaratildi/yangilandi`)
      onDone()
    } catch (e) { setErr(e.message) }
    finally { setBusy(false) }
  }

  const allOn = models && models.length > 0 && models.every(m => selected[m.model])

  return (
    <div className="login-wrap" style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,.6)' }}>
      <div className="login-box" style={{ width: 480, maxHeight: '85vh', overflowY: 'auto' }}>
        <h1>⬇ Odoo import</h1>
        <div className="sub">Odoo XML-RPC orqali modellar va ularning field'larini avtomatik olish</div>

        <label>Odoo URL</label>
        <input placeholder="https://odoo.uzcompany.uz" value={f.url} onChange={e => setF({ ...f, url: e.target.value })} />
        <label>Database</label>
        <input value={f.db} onChange={e => setF({ ...f, db: e.target.value })} />
        <label>Login (email)</label>
        <input value={f.login} onChange={e => setF({ ...f, login: e.target.value })} />
        <label>Parol yoki API-key</label>
        <input type="password" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} />
        <label>Sistem nomi (xaritada)</label>
        <input value={f.system_name} onChange={e => setF({ ...f, system_name: e.target.value })} />

        {err && <div className="err">{err}</div>}

        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <button className="btn" disabled={busy || !f.url || !f.db || !f.login} onClick={check}>
            {busy ? 'Kutilmoqda…' : '🔍 Modellarni tekshirish'}
          </button>
          {models && (
            <button className="btn btn-accent" disabled={busy} onClick={doImport}>
              ⬇ Tanlanganlarni import qilish
            </button>
          )}
        </div>

        {models && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '16px 0 6px' }}>
              <b style={{ fontSize: 13 }}>{models.length} ta model topildi</b>
              <button className="btn btn-sm" onClick={() => {
                const all = {}
                models.forEach(m => { all[m.model] = !allOn })
                setSelected(all)
              }}>{allOn ? 'Barchasini olib tashlash' : 'Barchasini tanlash'}</button>
            </div>
            <div style={{ maxHeight: 240, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 8, padding: 8 }}>
              {models.map(m => (
                <label key={m.model} style={{ display: 'flex', gap: 8, alignItems: 'center', textTransform: 'none', letterSpacing: 0, color: 'var(--text)', fontSize: 12, margin: '4px 0', cursor: 'pointer' }}>
                  <input type="checkbox" style={{ width: 'auto' }} checked={!!selected[m.model]}
                    onChange={e => setSelected({ ...selected, [m.model]: e.target.checked })} />
                  <b>{m.name}</b> <span style={{ color: 'var(--muted)' }}>({m.model})</span>
                </label>
              ))}
            </div>
          </>
        )}

        <button className="btn btn-sm" style={{ marginTop: 16, width: '100%' }} onClick={onClose}>Yopish</button>
      </div>
    </div>
  )
}