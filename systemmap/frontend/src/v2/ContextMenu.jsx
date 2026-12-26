import { api } from '../api'

export default function ContextMenu({ ctx, systems, stores, onClose, onAddSystem, onAddBlock, onSelect, onFocus, act }) {
  const items = []

  if (ctx.kind === 'pane') {
    items.push({ label: '+ Tizim qo\'shish', fn: onAddSystem })
  }

  if (ctx.kind === 'node') {
    const n = ctx.node
    if (n.type === 'block') {
      const st = stores.find(x => x.id === +n.id.slice(4))
      if (st) {
        items.push({ label: '✏️ Tahrirlash', fn: () => onSelect({ type: 'block', id: st.id }) })
        items.push({ label: '🔗 Bog\'lash (handle\'dan torting)', fn: () => onSelect({ type: 'block', id: st.id }), hint: true })
        items.push({ sep: true })
        items.push({ label: '🗑 O\'chirish', danger: true, fn: () => act(() => api.deleteStore(st.id)) })
      }
    } else if (n.type === 'system') {
      const s = systems.find(x => x.id === +n.id.slice(4))
      if (s) {
        items.push({ label: '+ Blok qo\'shish', fn: () => onAddBlock(s.id) })
        items.push({ label: '⤢ Ichiga kirish', fn: () => onFocus(s.id) })
        items.push({ label: '✏️ Tahrirlash', fn: () => onSelect({ type: 'system', id: s.id }) })
        items.push({ sep: true })
        items.push({ label: '🗑 O\'chirish', danger: true, fn: () => act(() => api.deleteSystem(s.id)) })
      }
    }
  }

  if (ctx.kind === 'edge') {
    const c = ctx.edge.data.conn
    items.push({ label: '⚡ API ma\'lumotlari', fn: () => onSelect({ type: 'conn', id: c.id }) })
    items.push({ sep: true })
    items.push({ label: '🗑 O\'chirish', danger: true, fn: () => act(() => api.deleteConnection(c.id)) })
  }

  return (
    <div className="v2-ctx" style={{ left: ctx.x, top: ctx.y }} onClick={onClose}>
      {items.map((it, i) => it.sep
        ? <div key={i} className="v2-ctx-sep" />
        : <div key={i} className={'v2-ctx-item' + (it.danger ? ' danger' : '') + (it.hint ? ' hint' : '')}
            onClick={e => { e.stopPropagation(); onClose(); it.fn() }}>
            {it.label}
          </div>)}
    </div>
  )
}