import { useState } from 'react'

export default function Sidebar({
  systems, stores, conns, sel, isAdmin,
  onSelect, onAddBlock, onAddSystem, onOdoo, onData,
  onExportCSV, onExportXLSX,
}) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState({})

  const ql = q.toLowerCase()
  const filt = s => !ql || s.name.toLowerCase().includes(ql)
  const shown = systems.filter(filt)

  return (
    <div className="side">
      <input placeholder="🔍 Qidirish (Ctrl+K)" value={q} onChange={e => setQ(e.target.value)} />
      {isAdmin && (
        <>
          <button className="btn btn-accent v2-sidebtn" onClick={onAddSystem}>+ Tizim qo'shish</button>
          <button className="btn v2-sidebtn" onClick={onOdoo}>⬇ Odoo import</button>
          <button className="btn v2-sidebtn" onClick={onData}>⬇ Ombor import</button>
        </>
      )}

      <h4>Tizimlar va bloklar</h4>
      {shown.map(s => {
        const blocks = stores.filter(st => st.system_id === s.id)
        const isOpen = open[s.id] !== false
        return (
          <div key={s.id}>
            <div className={'it v2-tree-sys' + (sel?.type === 'system' && sel.id === s.id ? ' sel' : '')}
              onClick={() => onSelect({ type: 'system', id: s.id })}>
              <span className="v2-caret" onClick={e => { e.stopPropagation(); setOpen(o => ({ ...o, [s.id]: !isOpen })) }}>
                {isOpen ? '▼' : '▶'}
              </span>
              <span className="dot" style={{ background: s.color }} />
              <b>{s.name}</b>
              <span className="v2-count2">{blocks.length}</span>
              {isAdmin && (
                <span className="v2-plus" title="Blok qo'shish"
                  onClick={e => { e.stopPropagation(); onAddBlock(s.id) }}>+</span>
              )}
            </div>
            {isOpen && blocks.map(b => (
              <div key={b.id} className={'it v2-tree-blk' + (sel?.type === 'block' && sel.id === b.id ? ' sel' : '')}
                style={{ paddingLeft: 30 }}
                onClick={() => onSelect({ type: 'block', id: b.id })}>
                ▪ {b.name}
              </div>
            ))}
          </div>
        )
      })}

      <h4>Bog'liqliklar</h4>
      {conns.map(c => (
        <div key={c.id} className={'it' + (sel?.type === 'conn' && sel.id === c.id ? ' sel' : '')}
          onClick={() => onSelect({ type: 'conn', id: c.id })}>
          ↳ {c.label || 'bog\'liqlik #' + c.id}
        </div>
      ))}

      <h4>Eksport</h4>
      <div className="v2-exp">
        <button className="btn btn-sm btn-accent" onClick={onExportXLSX}>⬇ Excel (.xlsx)</button>
        <button className="btn btn-sm" onClick={() => onExportCSV('tizimlar')}>⬇ Tizimlar CSV</button>
        <button className="btn btn-sm" onClick={() => onExportCSV('malumot_joylari')}>⬇ Bloklar CSV</button>
        <button className="btn btn-sm" onClick={() => onExportCSV('boglanishlar')}>⬇ Bog'liqliklar CSV</button>
      </div>
    </div>
  )
}