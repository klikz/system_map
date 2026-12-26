import { useEffect, useRef, useState, useCallback } from 'react'
import { DataSet } from 'vis-data'
import { Network } from 'vis-network'
import { api, exportCSV, exportXLSX } from './api'
import OdooImport from './OdooImport'
import DataImport from './DataImport'

const KINDS = ['system', 'database', 'api', 'service']
const STORE_KINDS = ['model', 'table', 'endpoint', 'file', 'queue', 'report']
const PROTOCOLS = ['REST (HTTP)', 'XML-RPC', 'DB (SQL)', 'FTP', 'WebSocket', 'Boshqa']
const FORMATS = ['JSON', 'XML', 'CSV', 'Boshqa']
const COLORS = ['#22d3ee', '#818cf8', '#34d399', '#fbbf24', '#f87171', '#a78bfa', '#f472b6']

const edgeColor = e =>
  e?.schedule === 'real-time' ? '#34d399' :
  e?.schedule === 'kunlik' ? '#fbbf24' :
  e?.schedule === 'haftalik' ? '#818cf8' : '#64748b'

export default function MapPage({ me }) {
  const [graph, setGraph] = useState({ nodes: [], edges: [] })
  const [systems, setSystems] = useState([])
  const [stores, setStores] = useState([])
  const [conns, setConns] = useState([])
  const [sel, setSel] = useState(null)
  const [detail, setDetail] = useState(false)
  const [q, setQ] = useState('')
  const [err, setErr] = useState('')
  const [tip, setTip] = useState(null)
  const [showOdoo, setShowOdoo] = useState(false)
  const [showData, setShowData] = useState(false)
  const [annotations, setAnnotations] = useState([])
  const [annMode, setAnnMode] = useState(false)
  const annModeRef = useRef(false)
  useEffect(() => { annModeRef.current = annMode }, [annMode])
  const canvasRef = useRef(null)
  const netRef = useRef(null)

  const isAdmin = me.role === 'admin'

  const reload = useCallback(async () => {
    try {
      const [g, s, st, c, an] = await Promise.all([
        api.graph(), api.systems(), api.stores(), api.connections(),
        api.annotations().catch(() => []),
      ])
      setGraph(g); setSystems(s); setStores(st); setConns(c); setAnnotations(an || []); setErr('')
    } catch (e) {
      if (e.code === 401) throw e
      setErr(e.message)
    }
  }, [])

  useEffect(() => { reload() }, [reload])

  // ---- vis-network render ----
  useEffect(() => {
    if (!canvasRef.current) return

    // Aylana bo'ylab boshlang'ich joylashuv — chiroyli va barqaror
    const circlePos = (n, radius) => {
      const pos = {}
      n.forEach((item, i) => {
        const a = (i / Math.max(n.length, 1)) * Math.PI * 2 - Math.PI / 2
        pos[item.id] = { x: Math.cos(a) * radius, y: Math.sin(a) * radius }
      })
      return pos
    }
    const sysPos = circlePos(systems, detail ? 340 : 280)
    // store'lar: ota tizim atrofida kichik yoy
    const storesBySys = {}
    stores.forEach(st => { (storesBySys[st.system_id] ||= []).push(st) })
    const storePos = {}
    Object.entries(storesBySys).forEach(([sysId, list]) => {
      const base = sysPos[+sysId] || { x: 0, y: 0 }
      list.forEach((st, i) => {
        const a = (i / Math.max(list.length, 1)) * Math.PI * 1.2 - Math.PI * 0.6
        storePos[st.id] = { x: base.x + Math.cos(a) * 150, y: base.y + Math.sin(a) * 150 }
      })
    })

    const sysById = Object.fromEntries(systems.map(s => [s.id, s]))
    const storeSys = Object.fromEntries(stores.map(st => [st.id, st.system_id]))

    let nodes = []
    let edges = []
    if (detail) {
      nodes = graph.nodes.map(n => {
        if (n.type === 'system') {
          const p = sysPos[n.id] || { x: 0, y: 0 }
          return {
            id: n.id, label: n.name, shape: 'box', x: p.x, y: p.y,
            color: { background: '#111c33', border: n.color || '#22d3ee', highlight: { background: '#164e63', border: n.color } },
            font: { color: '#f1f5f9', size: 14, face: 'Segoe UI' },
            margin: 10, borderWidth: 2, _raw: n,
          }
        }
        const p = storePos[n.id - 100000] || { x: 0, y: 0 }
        const sys = sysById[storeSys[n.id - 100000]]
        return {
          id: n.id, label: n.name, shape: 'box', x: p.x, y: p.y,
          color: { background: '#0b1120', border: sys?.color || '#334e68' },
          font: { color: '#94a3b8', size: 11, face: 'Consolas' },
          margin: 6, borderWidth: 1, _raw: n,
        }
      })
      edges = graph.edges.map(e => ({
        id: e.id, from: e.from, to: e.to, label: e.label,
        color: { color: edgeColor(e), highlight: '#67e8f9' },
        font: { color: '#67e8f9', size: 10, strokeWidth: 0, background: '#0b1120' },
        arrows: e.direction === 'two-way' ? 'to, from' : 'to',
        width: e.schedule === 'real-time' ? 2.5 : 1.5, _raw: e,
      }))
      stores.forEach(st => {
        edges.push({
          id: 'parent' + st.id, from: st.id, to: st.system_id,
          color: { color: '#1e293b' }, width: 1, dashes: [4, 4], arrows: '',
        })
      })
    } else {
      nodes = systems.map(s => {
        const p = sysPos[s.id] || { x: 0, y: 0 }
        return {
          id: s.id, label: s.name, shape: 'box', x: p.x, y: p.y,
          color: { background: '#111c33', border: s.color || '#22d3ee', highlight: { background: '#164e63', border: s.color } },
          font: { color: '#f1f5f9', size: 14, face: 'Segoe UI' },
          margin: 10, borderWidth: 2, _raw: s,
        }
      })
      const seen = new Set()
      graph.edges.forEach(e => {
        let from = e.from, to = e.to
        if (from > 100000) from = storeSys[from - 100000]
        if (to > 100000) to = storeSys[to - 100000]
        if (from === to) return
        const key = Math.min(from, to) + '-' + Math.max(from, to) + (e.direction === 'two-way' ? 'b' : '')
        if (seen.has(key)) return
        seen.add(key)
        edges.push({
          id: 'agg' + key, from, to,
          color: { color: edgeColor(e) },
          width: e.schedule === 'real-time' ? 2.5 : 1.5,
          arrows: e.direction === 'two-way' ? 'to, from' : 'to',
        })
      })
    }

    // Annotatsiyalar — erkin matnli yorliqlar
    annotations.forEach(a => nodes.push({
      id: 'ann' + a.id,
      label: a.text.length > 24 ? a.text.slice(0, 24) + '…' : a.text,
      shape: 'box', x: a.x, y: a.y,
      color: { background: a.color || '#fbbf24', border: '#92400e', highlight: { background: '#fde68a', border: '#92400e' } },
      font: { color: '#1e293b', size: 11 }, margin: 6, borderWidth: 1, _ann: a,
    }))

    const network = new Network(canvasRef.current, {
      nodes: new DataSet(nodes), edges: new DataSet(edges),
    }, {
      physics: { barnesHut: { springLength: 240, avoidOverlap: 0.7 }, stabilization: { iterations: 150 } },
      interaction: { hover: true, zoomView: true, dragNodes: true, tooltipDelay: 150 },
    })

    // Tooltip (hover)
    const showTip = (pointer, html) => setTip({ x: pointer.DOM.x + 14, y: pointer.DOM.y + 10, html })
    const hideTip = () => setTip(null)
    network.on('hoverNode', p => {
      const n = nodes.find(x => x.id === p.node)
      if (!n?._raw) return
      const r = n._raw
      const html = r.type === 'system'
        ? `<b>${r.name}</b><br>${r.kind}${r.description ? '<br>' + r.description : ''}`
        : `<b>${r.name}</b><br>${r.kind}${r.ref ? ' · ' + r.ref : ''}${r.description ? '<br>' + r.description : ''}`
      showTip(p.pointer, html)
    })
    network.on('hoverEdge', p => {
      const e = edges.find(x => x.id === p.edge)
      if (!e?._raw) return
      const r = e._raw
      showTip(p.pointer, `<b>${r.label || 'Bog\'liqlik'}</b><br>${[r.protocol, r.format, r.schedule].filter(Boolean).join(' · ')}${r.description ? '<br>' + r.description : ''}`)
    })
    network.on('blurNode', hideTip)
    network.on('blurEdge', hideTip)

    network.on('click', params => {
      if (params.nodes.length) {
        const n = nodes.find(x => x.id === params.nodes[0])
        if (n?._ann) { setSel({ type: 'ann', id: n._ann.id }); return }
        if (n?._raw) setSel({ type: n._raw.type, id: n._raw.type === 'store' ? n._raw.id - 100000 : n._raw.id })
      } else if (params.edges.length) {
        const e = edges.find(x => x.id === params.edges[0])
        if (e?._raw) setSel({ type: 'conn', id: e._raw.id })
      } else if (annModeRef.current && params.pointer) {
        const pos = network.DOMtoCanvas(params.pointer.DOM)
        const text = window.prompt('Annotatsiya matni:')
        if (text && text.trim()) {
          act(() => api.createAnnotation({ x: pos.x, y: pos.y, text: text.trim() }))
        }
      }
    })
    netRef.current = network
    return () => { network.destroy(); netRef.current = null }
  }, [graph, systems, stores, detail, annotations])

  async function act(fn) {
    try { await fn(); await reload() } catch (e) { setErr(e.message) }
  }

  const sysName = id => systems.find(s => s.id === id)?.name || '?'

  return (
    <div className="layout">
      <div className="side">
        <input placeholder="🔍 Qidirish…" value={q}
          onChange={e => { setQ(e.target.value); api.systems(e.target.value).then(setSystems).catch(() => {}) }} />
        {isAdmin && q === '' && (
          <button className="btn btn-accent" style={{ width: '100%', marginTop: 10 }}
            onClick={() => act(() => api.createSystem({ name: 'Yangi tizim', kind: 'system', color: COLORS[systems.length % COLORS.length] }))}>
            + Tizim qo'shish
          </button>
        )}
        {isAdmin && q === '' && (
          <button className="btn" style={{ width: '100%', marginTop: 6 }} onClick={() => setShowOdoo(true)}>
            ⬇ Odoo import (XML-RPC)
          </button>
        )}
        {isAdmin && q === '' && (
          <button className="btn" style={{ width: '100%', marginTop: 6 }} onClick={() => setShowData(true)}>
            ⬇ Ombor import (MySQL/PG/OData)
          </button>
        )}
        <h4>Tizimlar</h4>
        {systems.map(s => (
          <div key={s.id} className={'it' + (sel?.type === 'system' && sel.id === s.id ? ' sel' : '')}
            onClick={() => setSel({ type: 'system', id: s.id })}>
            <span className="dot" style={{ background: s.color }} /> {s.name}
          </div>
        ))}
        <h4>Bog'liqliklar</h4>
        {conns.map(c => (
          <div key={c.id} className={'it' + (sel?.type === 'conn' && sel.id === c.id ? ' sel' : '')}
            onClick={() => setSel({ type: 'conn', id: c.id })}>
            ↳ {c.label || sysName(c.from_system_id) + ' → ' + sysName(c.to_system_id)}
          </div>
        ))}
        <h4>Eksport</h4>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <button className="btn btn-sm btn-accent" onClick={exportXLSX}>⬇ Barchasi (Excel .xlsx)</button>
          <button className="btn btn-sm" onClick={() => exportCSV('tizimlar')}>⬇ Tizimlar CSV</button>
          <button className="btn btn-sm" onClick={() => exportCSV('malumot_joylari')}>⬇ Ma'lumot joylari CSV</button>
          <button className="btn btn-sm" onClick={() => exportCSV('boglanishlar')}>⬇ Bog'liqliklar CSV</button>
        </div>
        <h4>Strelka ranglari</h4>
        <div style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.8 }}>
          <span style={{ color: '#34d399' }}>━</span> real vaqt<br />
          <span style={{ color: '#fbbf24' }}>━</span> kunlik<br />
          <span style={{ color: '#818cf8' }}>━</span> haftalik<br />
          <span style={{ color: '#64748b' }}>━</span> boshqa
        </div>
      </div>

      <div className="canvas">
        <div className="toolbar">
          <button className="btn btn-sm" onClick={() => setDetail(d => !d)}>
            {detail ? '⊟ Tizimlar ko\'rinishi' : '⊞ Batafsil (store\'lar)'}
          </button>
          {isAdmin && (
            <button className={'btn btn-sm' + (annMode ? ' btn-accent' : '')}
              onClick={() => setAnnMode(m => !m)}
              title="Yoniq holatda: xaritani bosib yangi yorliq qo'shasiz">
              📌 Annotatsiya
            </button>
          )}
          {netRef.current && <button className="btn btn-sm" onClick={() => netRef.current.fit({ animation: true })}>⤢ Moslash</button>}
        </div>
        {err && <div style={{ position: 'absolute', bottom: 12, left: 12, color: '#f87171', fontSize: 12, zIndex: 5 }}>{err}</div>}
        {tip && (
          <div style={{
            position: 'absolute', left: tip.x, top: tip.y, zIndex: 10, pointerEvents: 'none',
            background: '#111c33', border: '1px solid #22d3ee55', borderRadius: 8, padding: '8px 12px',
            fontSize: 12, maxWidth: 260, boxShadow: '0 4px 16px rgba(0,0,0,.5)',
          }} dangerouslySetInnerHTML={{ __html: tip.html }} />
        )}
        <div ref={canvasRef} style={{ width: '100%', height: '100%' }} />
      </div>

      {sel?.type === 'system' && (
        <SystemPanel id={sel.id} me={me} sys={systems.find(s => s.id === sel.id)}
          stores={stores.filter(st => st.system_id === sel.id)}
          onClose={() => setSel(null)} onReload={reload} act={act} />
      )}
      {sel?.type === 'store' && (
        <StorePanel id={sel.id} me={me} store={stores.find(st => st.id === sel.id)}
          onClose={() => setSel(null)} act={act} />
      )}
      {sel?.type === 'conn' && (
        <ConnPanel id={sel.id} me={me} conn={conns.find(c => c.id === sel.id)}
          systems={systems} stores={stores} onClose={() => setSel(null)} act={act} />
      )}
      {showOdoo && (
        <OdooImport onClose={() => setShowOdoo(false)}
          onDone={() => { setShowOdoo(false); reload(); setDetail(true) }} />
      )}
      {showData && (
        <DataImport systems={systems} onClose={() => setShowData(false)}
          onDone={() => { setShowData(false); reload(); setDetail(true) }} />
      )}
      {sel?.type === 'ann' && (
        <AnnotationPanel ann={annotations.find(a => a.id === sel.id)}
          onClose={() => setSel(null)} act={act} />
      )}
    </div>
  )
}

// ---------- Annotatsiya paneli ----------
function AnnotationPanel({ ann, onClose, act }) {
  const [text, setText] = useState(ann?.text || '')
  if (!ann) return null
  return (
    <div className="panel">
      <h3>📌 Annotatsiya</h3>
      <div className="sub">ID: {ann.id}</div>
      <label>Matn</label>
      <textarea rows={3} value={text} onChange={e => setText(e.target.value)} />
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button className="btn btn-accent btn-sm" onClick={() => act(() => api.updateAnnotation(ann.id, { ...ann, text }).then(onClose))}>💾 Saqlash</button>
        <button className="btn btn-danger btn-sm" onClick={() => act(async () => { await api.deleteAnnotation(ann.id); onClose() })}>🗑</button>
      </div>
      <button className="btn btn-sm" style={{ marginTop: 14, width: '100%' }} onClick={onClose}>Yopish</button>
    </div>
  )
}

// ---------- Tizim paneli ----------
function SystemPanel({ id, me, sys, stores, onClose, onReload, act }) {
  const [f, setF] = useState(sys || {})
  const [newStore, setNewStore] = useState('')
  const isAdmin = me.role === 'admin'
  useEffect(() => { if (sys) setF(sys) }, [sys?.id])
  if (!sys) return null

  return (
    <div className="panel">
      <h3>{sys.name}</h3>
      <div className="sub">tizim · {stores.length} ta ma'lumot joyi</div>
      {isAdmin ? <>
        <label>Nomi</label>
        <input value={f.name || ''} onChange={e => setF({ ...f, name: e.target.value })} />
        <label>Turi</label>
        <select value={f.kind || 'system'} onChange={e => setF({ ...f, kind: e.target.value })}>
          {KINDS.map(k => <option key={k} value={k}>{k}</option>)}
        </select>
        <label>Rang</label>
        <div style={{ display: 'flex', gap: 6 }}>
          {COLORS.map(c => (
            <span key={c} onClick={() => setF({ ...f, color: c })}
              style={{ width: 22, height: 22, borderRadius: 6, background: c, cursor: 'pointer', border: f.color === c ? '2px solid #fff' : '2px solid transparent' }} />
          ))}
        </div>
        <label>Tavsif</label>
        <textarea rows={2} value={f.description || ''} onChange={e => setF({ ...f, description: e.target.value })} />
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button className="btn btn-accent btn-sm" onClick={() => act(() => api.updateSystem(id, f))}>💾 Saqlash</button>
          <button className="btn btn-danger btn-sm" onClick={() => act(async () => { await api.deleteSystem(id); onClose() })}>🗑</button>
        </div>
      </> : <div className="sub">{sys.kind} · {sys.description}</div>}

      <label style={{ marginTop: 18 }}>Ma'lumot joylari</label>
      {stores.map(st => (
        <div key={st.id} className="store-row">
          <span className="nm">{st.name}</span>
          <span className="tag">{st.ref || st.kind}</span>
        </div>
      ))}
      {isAdmin && (
        <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
          <input placeholder="Yangi joy nomi (masalan: Mahsulotlar)" value={newStore}
            onChange={e => setNewStore(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && newStore && act(() => api.createStore2({ system_id: id, name: newStore, kind: 'model' }).then(onReload))} />
          <button className="btn btn-sm" disabled={!newStore}
            onClick={() => { act(() => api.createStore2({ system_id: id, name: newStore, kind: 'model' })); setNewStore('') }}>+</button>
        </div>
      )}
      <button className="btn btn-sm" style={{ marginTop: 14, width: '100%' }} onClick={onClose}>Yopish</button>
    </div>
  )
}

// ---------- Store paneli (field'lar dynamic qatorlar bilan) ----------
function StorePanel({ id, me, store, onClose, act }) {
  const [f, setF] = useState(store || {})
  useEffect(() => { if (store) setF(store) }, [store?.id])
  if (!store) return null
  const isAdmin = me.role === 'admin'

  const fields = Array.isArray(f.key_fields) ? f.key_fields : []
  const setField = (i, key, val) => {
    const next = fields.map((x, j) => j === i ? { ...x, [key]: val } : x)
    setF({ ...f, key_fields: next })
  }
  const addField = () => setF({ ...f, key_fields: [...fields, { name: '', note: '' }] })
  const delField = i => setF({ ...f, key_fields: fields.filter((_, j) => j !== i) })

  return (
    <div className="panel">
      <h3>{store.name}</h3>
      <div className="sub">ma'lumot joyi · {store.kind}</div>
      {isAdmin ? <>
        <label>Nomi</label>
        <input value={f.name || ''} onChange={e => setF({ ...f, name: e.target.value })} />
        <label>Turi</label>
        <select value={f.kind || 'model'} onChange={e => setF({ ...f, kind: e.target.value })}>
          {STORE_KINDS.map(k => <option key={k} value={k}>{k}</option>)}
        </select>
        <label>Texnik ref (Odoo model, jadval, URL)</label>
        <input value={f.ref || ''} onChange={e => setF({ ...f, ref: e.target.value })} />

        <label>Muhim maydonlar</label>
        {fields.map((fl, i) => (
          <div key={i} style={{ display: 'flex', gap: 5, marginBottom: 5 }}>
            <input placeholder="nom" value={fl.name || ''} onChange={e => setField(i, 'name', e.target.value)} />
            <input placeholder="izoh" value={fl.note || ''} onChange={e => setField(i, 'note', e.target.value)} />
            <button className="btn btn-sm btn-danger" onClick={() => delField(i)}>✕</button>
          </div>
        ))}
        <button className="btn btn-sm" onClick={addField}>+ Maydon qo'shish</button>

        <label>Tavsif</label>
        <textarea rows={2} value={f.description || ''} onChange={e => setF({ ...f, description: e.target.value })} />
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button className="btn btn-accent btn-sm" onClick={() => act(() => api.updateStore(id, f))}>💾 Saqlash</button>
          <button className="btn btn-danger btn-sm" onClick={() => act(async () => { await api.deleteStore(id); onClose() })}>🗑</button>
        </div>
      </> : <div className="sub">{f.ref} {f.description}</div>}
      <button className="btn btn-sm" style={{ marginTop: 14, width: '100%' }} onClick={onClose}>Yopish</button>
    </div>
  )
}

// ---------- Bog'liqlik paneli ----------
function ConnPanel({ id, me, conn, systems, stores, onClose, act }) {
  const [f, setF] = useState(conn || {})
  const [revs, setRevs] = useState([])
  const [showHist, setShowHist] = useState(false)
  useEffect(() => {
    if (conn) setF(conn)
    if (conn) api.revisions('?entity=connection&entity_id=' + conn.id).then(setRevs).catch(() => {})
  }, [conn?.id])
  if (!conn) return null
  const isAdmin = me.role === 'admin'
  const storesOf = sid => stores.filter(st => st.system_id === sid)

  return (
    <div className="panel">
      <h3>✏️ Bog'liqlik</h3>
      <div className="sub">ID: {conn.id}{conn.schedule ? ' · ' + conn.schedule : ''}</div>
      {isAdmin ? <>
        <label>Manba tizim</label>
        <select value={f.from_system_id || ''} onChange={e => setF({ ...f, from_system_id: +e.target.value, from_store_id: null })}>
          {systems.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <label>Manba ma'lumot joyi (ixtiyoriy)</label>
        <select value={f.from_store_id || ''} onChange={e => setF({ ...f, from_store_id: e.target.value ? +e.target.value : null })}>
          <option value="">— tizim darajasi —</option>
          {storesOf(f.from_system_id).map(st => <option key={st.id} value={st.id}>{st.name}</option>)}
        </select>
        <label>Manzil tizim</label>
        <select value={f.to_system_id || ''} onChange={e => setF({ ...f, to_system_id: +e.target.value, to_store_id: null })}>
          {systems.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <label>Manzil ma'lumot joyi (ixtiyoriy)</label>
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
        <label>API URL (shablon, :param bilan)</label>
        <input placeholder="https://.../api/products?workshop_id=:id" value={f.api_url || ''} onChange={e => setF({ ...f, api_url: e.target.value })} />
        <label>Auth (header)</label>
        <input placeholder="Bearer Token" value={f.auth_note || ''} onChange={e => setF({ ...f, auth_note: e.target.value })} />
        <label>Qanday ma'lumot o'tadi?</label>
        <textarea rows={3} value={f.description || ''} onChange={e => setF({ ...f, description: e.target.value })} />
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button className="btn btn-accent btn-sm" onClick={() => act(() => api.updateConnection(id, f))}>💾 Saqlash</button>
          <button className="btn btn-danger btn-sm" onClick={() => act(async () => { await api.deleteConnection(id); onClose() })}>🗑</button>
        </div>
        <button className="btn btn-sm" style={{ marginTop: 8, width: '100%' }} onClick={() => setShowHist(h => !h)}>
          🕘 Tarix {showHist ? 'yashirish' : 'ko\'rsatish'} ({revs.length})
        </button>
        {showHist && revs.map(rv => (
          <div key={rv.id} className="store-row">
            <span className="nm">{rv.created_at} · {rv.user || '?'}</span>
            <button className="btn btn-sm" onClick={() => act(() => api.restore(rv.id))}>Qaytarish</button>
          </div>
        ))}
      </> : (
        <div className="sub">
          {conn.protocol} · {conn.format}<br />{conn.transform}<br />
          {conn.api_url && <>URL: <code style={{ color: '#67e8f9' }}>{conn.api_url}</code><br /></>}
          {conn.auth_note && <>Auth: {conn.auth_note}<br /></>}
          {conn.description}
        </div>
      )}
      <button className="btn btn-sm" style={{ marginTop: 14, width: '100%' }} onClick={onClose}>Yopish</button>
    </div>
  )
}