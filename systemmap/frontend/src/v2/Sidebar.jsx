import { useState } from 'react'

export default function Sidebar({
  systems, stores, conns, sel, isAdmin,
  onSelect, onAddBlock, onAddSystem,
  onExportCSV, onExportXLSX,
}) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState({})

  const ql = q.trim().toLowerCase()

  // Global qidiruv: tizim + blok + bog'liqlik
  const res = ql ? {
    systems: systems.filter(s => s.name.toLowerCase().includes(ql)),
    blocks: stores.filter(st =>
      st.name.toLowerCase().includes(ql) || (st.ref || '').toLowerCase().includes(ql)),
    conns: conns.filter(c => (c.label || '').toLowerCase().includes(ql)),
  } : null

  const sysName = id => systems.find(s => s.id === id)?.name || '?'
  const total = res ? res.systems.length + res.blocks.length + res.conns.length : 0

  return (
    <div className="side">
      <input placeholder="🔍 Qidirish: tizim, blok, bog'liqlik…" value={q}
        onChange={e => setQ(e.target.value)} />
      {isAdmin && (
        <button className="btn btn-accent v2-sidebtn" onClick={onAddSystem}>+ Tizim qo'shish</button>
      )}

      {ql ? (
        <>
          <h4>Natijalar ({total})</h4>
          {res.systems.map(s => (
            <div key={'s' + s.id}
              className={'it' + (sel?.type === 'system' && sel.id === s.id ? ' sel' : '')}
              onClick={() => onSelect({ type: 'system', id: s.id })}>
              <span className="dot" style={{ background: s.color }} />
              <b>{s.name}</b>
              <span className="v2-kind">tizim</span>
            </div>
          ))}
          {res.blocks.map(b => (
            <div key={'b' + b.id}
              className={'it v2-tree-blk' + (sel?.type === 'block' && sel.id === b.id ? ' sel' : '')}
              onClick={() => onSelect({ type: 'block', id: b.id })}>
              ▪ {b.name} <span className="v2-ref">{sysName(b.system_id)}</span>
            </div>
          ))}
          {res.conns.map(c => (
            <div key={'c' + c.id}
              className={'it' + (sel?.type === 'conn' && sel.id === c.id ? ' sel' : '')}
              onClick={() => onSelect({ type: 'conn', id: c.id })}>
              ↳ {c.label || 'bog' + "'" + 'liqlik #' + c.id}
            </div>
          ))}
          {!total && <div className="sub">Hech narsa topilmadi</div>}
        </>
      ) : (
        <>
          <h4>Tizimlar va bloklar</h4>
          {systems.map(s => {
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
              ↳ {c.label || 'bog' + "'" + 'liqlik #' + c.id}
            </div>
          ))}
        </>
      )}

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