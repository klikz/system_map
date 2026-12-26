import { useState } from 'react'
import { Handle, Position } from '@xyflow/react'

// ---------- Tizim konteyneri ----------
export function SystemNode({ id, data, selected }) {
  const s = data.system
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(s.name)

  function commit() {
    setEditing(false)
    if (name.trim() && name.trim() !== s.name) data.onRename(s.id, name.trim())
  }

  return (
    <div className="v2-sys" style={{
      width: '100%', height: '100%', borderRadius: 14,
      border: `2px solid ${selected ? '#ffffff' : (s.color || '#22d3ee') + '88'}`,
      background: 'rgba(15,23,42,.72)', backdropFilter: 'blur(2px)',
      boxShadow: selected ? '0 0 0 3px #ffffff55, 0 0 22px #ffffff33' : '0 6px 24px rgba(0,0,0,.35)',
    }}>
      <div className="v2-sys-head" style={{ borderColor: (s.color || '#22d3ee') + '55' }}>
        <span className="v2-dot" style={{ background: s.color || '#22d3ee' }} />
        {editing ? (
          <input className="v2-rename" autoFocus value={name}
            onChange={e => setName(e.target.value)}
            onBlur={commit}
            onKeyDown={e => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') { setName(s.name); setEditing(false) } }}
            onClick={e => e.stopPropagation()} />
        ) : (
          <b className="v2-sys-name" onDoubleClick={e => { e.stopPropagation(); if (data.isAdmin) setEditing(true) }}
            title="Ikki marta bosib nomini o'zgartiring">
            {s.name}
          </b>
        )}
        <span className="v2-count">{data.count} blok</span>
        {data.isAdmin && (
          <button className="v2-add" title="Blok qo'shish"
            onClick={e => { e.stopPropagation(); data.onAddBlock(s.id) }}>+</button>
        )}
        <button className="v2-add" title="Ichiga kirish" style={{ background: 'transparent', color: '#67e8f9' }}
          onClick={e => { e.stopPropagation(); data.onFocus(s.id) }}>⤢</button>
      </div>
      {s.description && <div className="v2-sys-desc">{s.description}</div>}
      <Handle type="target" id="in-l" position={Position.Left} className="v2-handle" />
      <Handle type="target" id="in-t" position={Position.Top} className="v2-handle" />
      <Handle type="source" id="out-r" position={Position.Right} className="v2-handle" />
      <Handle type="source" id="out-b" position={Position.Bottom} className="v2-handle" />
    </div>
  )
}

// ---------- Blok ----------
export function BlockNode({ id, data, selected }) {
  const b = data.block
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(b.name)

  function commit() {
    setEditing(false)
    if (name.trim() && name.trim() !== b.name) data.onRename(b.id, name.trim())
  }

  return (
    <div className="v2-block" style={{
      borderColor: selected ? '#ffffff' : '#334e68',
      boxShadow: selected ? '0 0 0 3px #ffffff66, 0 0 18px #ffffff44' : '0 3px 10px rgba(0,0,0,.4)',
    }}>
      <Handle type="target" id="in-l" position={Position.Left} className="v2-handle" />
      <Handle type="target" id="in-t" position={Position.Top} className="v2-handle" />
      <div className="v2-block-name"
        onDoubleClick={e => { e.stopPropagation(); if (data.isAdmin) setEditing(true) }}
        title="Ikki marta bosib nomini o'zgartiring">
        {editing ? (
          <input className="v2-rename" autoFocus value={name}
            onChange={e => setName(e.target.value)}
            onBlur={commit}
            onKeyDown={e => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') { setName(b.name); setEditing(false) } }}
            onClick={e => e.stopPropagation()} />
        ) : name}
      </div>
      <div className="v2-block-meta">
        <span className="v2-kind">{b.kind}</span>
        {b.ref && <span className="v2-ref">{b.ref}</span>}
      </div>
      <Handle type="source" id="out-r" position={Position.Right} className="v2-handle" />
      <Handle type="source" id="out-b" position={Position.Bottom} className="v2-handle" />
    </div>
  )
}

// ---------- Portal (boshqa tizim — focus rejimida) ----------
export function PortalNode({ data }) {
  return (
    <div className="v2-portal" style={{ borderColor: data.system.color || '#334e68' }}>
      <span className="v2-dot" style={{ background: data.system.color || '#334e68' }} />
      {data.system.name}
      <span className="v2-portal-hint">→ ichiga kirish: ⤢</span>
    </div>
  )
}