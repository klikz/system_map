import { useState } from 'react'

export default function Palette({ systems, stores, onClose, onAddSystem, onSelect, onFocus }) {
  const [q, setQ] = useState('')
  const ql = q.toLowerCase()

  const actions = []
  actions.push({ label: '+ Tizim qo\'shish', fn: onAddSystem })
  systems.forEach(s => {
    actions.push({ label: `⤢ "${s.name}" ichiga kirish`, fn: () => onFocus(s.id) })
  })

  const ents = []
  systems.forEach(s => { if (!ql || s.name.toLowerCase().includes(ql)) ents.push({ label: 'Tizim: ' + s.name, fn: () => onSelect({ type: 'system', id: s.id }) }) })
  stores.forEach(st => { if (!ql || st.name.toLowerCase().includes(ql)) ents.push({ label: 'Blok: ' + st.name, fn: () => onSelect({ type: 'block', id: st.id }) }) })

  const shownActions = actions.filter(a => !ql || a.label.toLowerCase().includes(ql))

  return (
    <div className="v2-pal-back" onClick={onClose}>
      <div className="v2-pal" onClick={e => e.stopPropagation()}>
        <input autoFocus placeholder="Amal yoki qidiruv… (Ctrl+K)" value={q} onChange={e => setQ(e.target.value)} />
        <div className="v2-pal-list">
          {shownActions.slice(0, 6).map((a, i) => (
            <div key={'a' + i} className="v2-pal-item" onClick={() => { onClose(); a.fn() }}>{a.label}</div>
          ))}
          {ents.slice(0, 10).map((e, i) => (
            <div key={'e' + i} className="v2-pal-item" onClick={() => { onClose(); e.fn() }}>{e.label}</div>
          ))}
          {!shownActions.length && !ents.length && <div className="v2-pal-empty">Hech narsa topilmadi</div>}
        </div>
      </div>
    </div>
  )
}