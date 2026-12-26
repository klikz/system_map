import { useEffect, useRef, useState } from 'react'
import { api } from '../api'

const KINDS = ['system', 'database', 'api', 'service']
const STORE_KINDS = ['model', 'table', 'endpoint', 'file', 'queue', 'report']
const PROTOCOLS = ['REST (HTTP)', 'XML-RPC', 'DB (SQL)', 'FTP', 'WebSocket', 'Boshqa']
const FORMATS = ['JSON', 'XML', 'CSV', 'Boshqa']
const COLORS = ['#22d3ee', '#818cf8', '#34d399', '#fbbf24', '#f87171', '#a78bfa', '#f472b6']

export default function Inspector({ sel, systems, stores, conns, act, onClose, onSelect, me }) {
  const isAdmin = me.role === 'admin'
  if (sel.type === 'block') {
    const st = stores.find(x => x.id === sel.id)
    return st ? <BlockInspector st={st} systems={systems} stores={stores} conns={conns} act={act} onClose={onClose} isAdmin={isAdmin} /> : null
  }
  if (sel.type === 'system') {
    const s = systems.find(x => x.id === sel.id)
    return s ? <SystemInspector s={s} stores={stores} conns={conns} act={act} onClose={onClose} isAdmin={isAdmin} /> : null
  }
  if (sel.type === 'conn' || sel.type === 'conn-new') {
    const c = sel.type === 'conn' ? conns.find(x => x.id === sel.id) : sel
    return <ConnInspector c={c} isNew={sel.type === 'conn-new'} systems={systems} stores={stores} act={act} onClose={onClose} isAdmin={isAdmin} />
  }
  if (sel.type === 'fedge') {
    const src = stores.find(x => x.id === sel.source)
    const tgt = stores.find(x => x.id === sel.target)
    return <FedgeInspector sel={sel} src={src} tgt={tgt} onClose={onClose} onSelect={onSelect} />
  }
  return null
}

// ---------- Field darajasidagi "manba" bog'liqligi ----------
function FedgeInspector({ sel, src, tgt, onClose, onSelect }) {
  return (
    <div className="panel">
      <h3>Field bog'liqligi</h3>
      <div className="sub">qiymat manba blokdan olinadi</div>
      <div className="v2-prow"><span>Qabul qiluvchi</span><b>{tgt?.name || '?'}{sel.field ? '.' + sel.field : ''}</b></div>
      <div className="v2-prow"><span>Manba</span><b>{src?.name || '?'}{sel.sourceField ? '.' + sel.sourceField : ''}</b></div>
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        {src && <button className="btn btn-sm" onClick={() => onSelect({ type: 'block', id: src.id })}>Manba blok</button>}
        {tgt && <button className="btn btn-sm" onClick={() => onSelect({ type: 'block', id: tgt.id })}>Qabul qiluvchi</button>}
        <button className="btn btn-sm v2-close" onClick={onClose}>Yopish</button>
      </div>
    </div>
  )
}

// ---------- Blok ----------
function BlockInspector({ st, systems, stores, conns, act, onClose, isAdmin }) {
  const [tab, setTab] = useState('info')
  const [f, setF] = useState(st)
  const [revs, setRevs] = useState([])
  useEffect(() => { setF(st) }, [st.id])
  useEffect(() => {
    if (tab === 'hist') api.revisions('?entity=store&entity_id=' + st.id).then(setRevs).catch(() => {})
  }, [tab])

  const fields = Array.isArray(f.key_fields) ? f.key_fields : []
  const setField = (i, k, v) => setF({ ...f, key_fields: fields.map((x, j) => j === i ? { ...x, [k]: v } : x) })
  const incoming = conns.filter(c => c.to_store_id === st.id)
  const outgoing = conns.filter(c => c.from_store_id === st.id)
  const sysName = id => systems.find(s => s.id === id)?.name || '?'

  return (
    <div className="panel">
      <h3>{st.name}</h3>
      <div className="sub">blok · {sysName(st.system_id)}</div>
      <div className="v2-tabs">
        {['info', 'params', 'links', 'hist'].map(t => (
          <button key={t} className={'v2-tab' + (tab === t ? ' on' : '')} onClick={() => setTab(t)}>
            {{ info: "Ma'lumot", params: 'Parametrlar', links: 'Bog\'liqliklar', hist: 'Tarix' }[t]}
          </button>
        ))}
      </div>

      {tab === 'info' && (isAdmin ? <>
        <label>Nomi</label>
        <input value={f.name || ''} onChange={e => setF({ ...f, name: e.target.value })} />
        <label>Turi</label>
        <select value={f.kind || 'model'} onChange={e => setF({ ...f, kind: e.target.value })}>
          {STORE_KINDS.map(k => <option key={k} value={k}>{k}</option>)}
        </select>
        <label>Tizim</label>
        <select value={f.system_id} onChange={e => setF({ ...f, system_id: +e.target.value })}>
          {systems.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <label>Texnik ref</label>
        <input value={f.ref || ''} onChange={e => setF({ ...f, ref: e.target.value })} />
        <label>Tavsif</label>
        <textarea rows={2} value={f.description || ''} onChange={e => setF({ ...f, description: e.target.value })} />
        <div className="v2-btnrow">
          <button className="btn btn-accent btn-sm" onClick={() => act(() => api.updateStore(st.id, f))}>💾 Saqlash</button>
          <button className="btn btn-danger btn-sm" onClick={() => act(async () => { await api.deleteStore(st.id); onClose() })}>🗑</button>
        </div>
      </> : <div className="sub">{f.kind} · {f.ref} · {f.description}</div>)}

      {tab === 'params' && (isAdmin ? <>
        {fields.map((fl, i) => (
          <div key={i} className="v2-fcard">
            <div className="v2-frow">
              <input placeholder="nom" value={fl.name || ''} onChange={e => setField(i, 'name', e.target.value)} />
              <input placeholder="izoh" value={fl.note || ''} onChange={e => setField(i, 'note', e.target.value)} />
              <button className="btn btn-sm btn-danger" onClick={() => setF({ ...f, key_fields: fields.filter((_, j) => j !== i) })}>✕</button>
            </div>
            <StorePicker value={fl.source_store} stores={stores} systems={systems}
              onPick={id => setField(i, 'source_store', id)} />
            <input className="v2-srcfield" placeholder="Manba field (masalan: value, name)"
              value={fl.source_field || ''}
              onChange={e => setField(i, 'source_field', e.target.value)} />
          </div>
        ))}
        <button className="btn btn-sm" onClick={() => setF({ ...f, key_fields: [...fields, { name: '', note: '' }] })}>+ Maydon</button>
        <div className="v2-btnrow">
          <button className="btn btn-accent btn-sm" onClick={() => act(() => api.updateStore(st.id, f))}>💾 Saqlash</button>
        </div>
      </> : <div className="sub">{fields.map(x => x.name).join(', ') || '—'}</div>)}

      {tab === 'links' && (
        <div>
          <label>Kiruvchi ({incoming.length})</label>
          {incoming.map(c => <div key={c.id} className="v2-link">← {label(c)}</div>)}
          <label>Chiquvchi ({outgoing.length})</label>
          {outgoing.map(c => <div key={c.id} className="v2-link">→ {label(c)}</div>)}
          {!incoming.length && !outgoing.length && <div className="sub">Bog'liqliklar yo'q</div>}
        </div>
      )}

      {tab === 'hist' && revs.map(rv => (
        <div key={rv.id} className="v2-link">
          {rv.created_at} · {rv.user || '?'}
          <button className="btn btn-sm" onClick={() => act(() => api.restore(rv.id))}>↩</button>
        </div>
      ))}
      {!revs.length && tab === 'hist' && <div className="sub">Tarix yo'q</div>}

      <button className="btn btn-sm v2-close" onClick={onClose}>Yopish</button>
    </div>
  )

  function label(c) {
    const fs = stores.find(s => s.id === c.from_store_id)?.name || sysName(c.from_system_id)
    const ts = stores.find(s => s.id === c.to_store_id)?.name || sysName(c.to_system_id)
    return (c.label || 'bog\'liqlik') + `: ${fs} → ${ts}`
  }
}

// ---------- Tizim ----------
function SystemInspector({ s, stores, conns, act, onClose, isAdmin }) {
  const [f, setF] = useState(s)
  useEffect(() => { setF(s) }, [s.id])
  const blocks = stores.filter(st => st.system_id === s.id)

  return (
    <div className="panel">
      <h3>{s.name}</h3>
      <div className="sub">tizim · {blocks.length} ta blok</div>
      {isAdmin ? <>
        <label>Nomi</label>
        <input value={f.name || ''} onChange={e => setF({ ...f, name: e.target.value })} />
        <label>Turi</label>
        <select value={f.kind || 'system'} onChange={e => setF({ ...f, kind: e.target.value })}>
          {KINDS.map(k => <option key={k} value={k}>{k}</option>)}
        </select>
        <label>Rang</label>
        <div className="v2-colors">
          {COLORS.map(c => (
            <span key={c} onClick={() => setF({ ...f, color: c })}
              style={{ background: c, border: f.color === c ? '2px solid #fff' : '2px solid transparent' }} />
          ))}
        </div>
        <label>Tavsif</label>
        <textarea rows={2} value={f.description || ''} onChange={e => setF({ ...f, description: e.target.value })} />
        <div className="v2-btnrow">
          <button className="btn btn-accent btn-sm" onClick={() => act(() => api.updateSystem(s.id, f))}>💾 Saqlash</button>
          <button className="btn btn-danger btn-sm" onClick={() => act(async () => { await api.deleteSystem(s.id); onClose() })}>🗑</button>
        </div>
      </> : <div className="sub">{s.kind} · {s.description}</div>}

      <label>Bloklar</label>
      {blocks.map(b => <div key={b.id} className="v2-link">▪ {b.name} <span className="v2-kind">{b.kind}</span></div>)}
      {!blocks.length && <div className="sub">Bloklar yo'q — konteynerdagi "+" tugmasi bilan qo'shing</div>}
      <button className="btn btn-sm v2-close" onClick={onClose}>Yopish</button>
    </div>
  )
}

// ---------- Bog'liqlik (forma) ----------
function ConnInspector({ c, isNew, systems, stores, act, onClose, isAdmin }) {
  const [f, setF] = useState(c)
  const [respFields, setRespFields] = useState([])
  useEffect(() => {
    setF(c)
    try {
      const v = typeof c?.api_response_fields === 'string' ? JSON.parse(c.api_response_fields || '[]') : (c?.api_response_fields || [])
      setRespFields(Array.isArray(v) ? v : [])
    } catch { setRespFields([]) }
  }, [c])
  if (!c) return null
  const storesOf = sid => stores.filter(st => st.system_id === sid)

  function save() {
    const payload = { ...f, api_response_fields: JSON.stringify(respFields) }
    if (isNew) return act(async () => { await api.createConnection(payload); onClose() })
    return act(() => api.updateConnection(c.id, payload))
  }

  if (!isAdmin) {
    return (
      <div className="panel">
        <h3>Bog'liqlik</h3>
        <div className="sub">{[c.protocol, c.format].filter(Boolean).join(' · ')}</div>
        {c.api_url && <div className="v2-prow"><span>API URL</span><code>{c.api_url}</code></div>}
        {c.auth_note && <div className="v2-prow"><span>Auth</span><code>{c.auth_note}</code></div>}
        <div className="sub">{c.description}</div>
        <button className="btn btn-sm v2-close" onClick={onClose}>Yopish</button>
      </div>
    )
  }

  return (
    <div className="panel">
      <h3>{isNew ? '➕ Yangi bog\'liqlik' : '✏️ Bog\'liqlik'}</h3>
      <div className="sub">{isNew ? 'Handle\'dan tortib yaratildi — to\'ldiring' : 'ID: ' + c.id}</div>

      <label>Manba tizim</label>
      <select value={f.from_system_id || ''} onChange={e => setF({ ...f, from_system_id: +e.target.value, from_store_id: null })}>
        {systems.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <label>Manba blok (ixtiyoriy)</label>
      <select value={f.from_store_id || ''} onChange={e => setF({ ...f, from_store_id: e.target.value ? +e.target.value : null })}>
        <option value="">— tizim darajasi —</option>
        {storesOf(f.from_system_id).map(st => <option key={st.id} value={st.id}>{st.name}</option>)}
      </select>
      <label>Manzil tizim</label>
      <select value={f.to_system_id || ''} onChange={e => setF({ ...f, to_system_id: +e.target.value, to_store_id: null })}>
        {systems.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <label>Manzil blok (ixtiyoriy)</label>
      <select value={f.to_store_id || ''} onChange={e => setF({ ...f, to_store_id: e.target.value ? +e.target.value : null })}>
        <option value="">— tizim darajasi —</option>
        {storesOf(f.to_system_id).map(st => <option key={st.id} value={st.id}>{st.name}</option>)}
      </select>
      <label>Nomi</label>
      <input value={f.label || ''} onChange={e => setF({ ...f, label: e.target.value })} />
      <label>Yo'nalish</label>
      <select value={f.direction || 'one-way'} onChange={e => setF({ ...f, direction: e.target.value })}>
        <option value="one-way">Bir tomonlama</option>
        <option value="two-way">Ikki tomonlama</option>
      </select>
      <label>Protokol</label>
      <select value={f.protocol || ''} onChange={e => setF({ ...f, protocol: e.target.value })}>
        <option value="">—</option>
        {PROTOCOLS.map(p => <option key={p} value={p}>{p}</option>)}
      </select>
      <label>Format</label>
      <select value={f.format || ''} onChange={e => setF({ ...f, format: e.target.value })}>
        <option value="">—</option>
        {FORMATS.map(p => <option key={p} value={p}>{p}</option>)}
      </select>
      <label>Jadval</label>
      <select value={f.schedule || ''} onChange={e => setF({ ...f, schedule: e.target.value })}>
        <option value="">—</option>
        <option value="real-time">Real vaqt</option>
        <option value="kunlik">Kunlik</option>
        <option value="haftalik">Haftalik</option>
      </select>
      <label>Transformatsiya</label>
      <input value={f.transform || ''} onChange={e => setF({ ...f, transform: e.target.value })} />
      <label>API URL (shablon)</label>
      <input placeholder="https://.../api/products?workshop_id=:id" value={f.api_url || ''} onChange={e => setF({ ...f, api_url: e.target.value })} />
      <label>Auth (header)</label>
      <input placeholder="Bearer Token" value={f.auth_note || ''} onChange={e => setF({ ...f, auth_note: e.target.value })} />
      <label>Metod</label>
      <select value={f.api_method || 'GET'} onChange={e => setF({ ...f, api_method: e.target.value })}>
        {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map(m => <option key={m} value={m}>{m}</option>)}
      </select>
      <label>Qo'shimcha header'lar</label>
      <input placeholder="Content-Type: application/json" value={f.api_headers || ''} onChange={e => setF({ ...f, api_headers: e.target.value })} />
      <label>📤 Request body (JSON)</label>
      <textarea rows={4} placeholder='{"workshop_id": 1, "limit": 100}' value={f.api_body || ''} onChange={e => setF({ ...f, api_body: e.target.value })} style={{ fontFamily: 'Consolas, monospace', fontSize: 11 }} />

      <label>📥 Qaytish field'lari (response)</label>
      {respFields.map((rf, i) => (
        <div key={i} className="v2-frow">
          <input placeholder="nom" value={rf.name || ''} onChange={e => setRespFields(respFields.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
          <input placeholder="izoh" value={rf.note || ''} onChange={e => setRespFields(respFields.map((x, j) => j === i ? { ...x, note: e.target.value } : x))} />
          <button className="btn btn-sm btn-danger" onClick={() => setRespFields(respFields.filter((_, j) => j !== i))}>✕</button>
        </div>
      ))}
      <button className="btn btn-sm" onClick={() => setRespFields([...respFields, { name: '', note: '' }])}>+ Field qo'shish</button>

      <label>Qanday ma'lumot o'tadi?</label>
      <textarea rows={2} value={f.description || ''} onChange={e => setF({ ...f, description: e.target.value })} />

      <div className="v2-btnrow">
        {isNew ? (
          <button className="btn btn-accent btn-sm" onClick={save}>💾 Yaratish</button>
        ) : (
          <>
            <button className="btn btn-accent btn-sm" onClick={save}>💾 Saqlash</button>
            <button className="btn btn-danger btn-sm" onClick={() => act(async () => { await api.deleteConnection(c.id); onClose() })}>🗑</button>
          </>
        )}
      </div>
      <button className="btn btn-sm v2-close" onClick={onClose}>Bekor qilish</button>
    </div>
  )
}
// Qidiruvli manba blok tanlagich (combobox)
// Ishonchli pattern: tugma bosilganda ochiladigan fixed-pozi siyali ro'yxat
// (panel overflow'i dropdown'ni qirqmaydi), ichida qidiruv maydoni.
function StorePicker({ value, stores, systems, onPick }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [pos, setPos] = useState(null)
  const wrapRef = useRef(null)

  const cur = stores.find(s => s.id === value)
  const curLabel = cur
    ? (systems.find(x => x.id === cur.system_id)?.name || '?') + ' › ' + cur.name
    : '— manba yo‘q —'
  const ql = q.trim().toLowerCase()
  const list = stores.filter(x =>
    !ql ||
    x.name.toLowerCase().includes(ql) ||
    (x.ref || '').toLowerCase().includes(ql) ||
    (systems.find(y => y.id === x.system_id)?.name || '').toLowerCase().includes(ql)
  )

  // Tashqariga bosilsa yopish
  useEffect(() => {
    if (!open) return
    const h = e => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [open])

  function toggle() {
    if (!open && wrapRef.current) {
      const r = wrapRef.current.getBoundingClientRect()
      setPos({ left: r.left, top: r.bottom + 4, width: Math.max(r.width, 280) })
    }
    setQ('')
    setOpen(o => !o)
  }

  return (
    <div className="v2-picker" ref={wrapRef}>
      <button type="button" className="v2-picker-trigger" onClick={toggle} title="Manba blokni tanlash">
        <span className="v2-picker-ico">🔗</span>
        <span className={cur ? 'v2-picker-cur' : 'v2-picker-none'}>{curLabel}</span>
        <span className="v2-picker-arrow">▾</span>
      </button>
      {open && pos && (
        <div className="v2-picker-list" style={{ position: 'fixed', left: pos.left, top: pos.top, width: pos.width }}>
          <input className="v2-picker-search" autoFocus placeholder="🔍 Qidirish: blok, ref yoki tizim…"
            value={q} onChange={e => setQ(e.target.value)} />
          <div className="v2-picker-scroll">
            <div className="v2-picker-item" onMouseDown={() => { onPick(null); setOpen(false) }}>
              — manba yo‘q —
            </div>
            {list.map(x => (
              <div key={x.id} className="v2-picker-item"
                onMouseDown={() => { onPick(x.id); setOpen(false) }}>
                {(systems.find(y => y.id === x.system_id)?.name || '?')} › <b>{x.name}</b>
              </div>
            ))}
            {!list.length && <div className="v2-picker-empty">Topilmadi</div>}
          </div>
        </div>
      )}
    </div>
  )
}
