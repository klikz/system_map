import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ReactFlow, Background, Controls, MiniMap,
  useNodesState, useEdgesState, useReactFlow, ReactFlowProvider,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { api, exportCSV, exportXLSX } from '../api'
import { ConfirmDialog, PromptDialog, toast } from '../ui'
import { SystemNode, BlockNode, PortalNode } from './nodes'
import { ApiEdge } from './ApiEdge'
import { FieldEdge } from './FieldEdge'
import Inspector from './Inspector'
import Sidebar from './Sidebar'
import ContextMenu from './ContextMenu'
import Palette from './Palette'

const nodeTypes = { system: SystemNode, block: BlockNode, portal: PortalNode }
const edgeTypes = { api: ApiEdge, fieldEdge: FieldEdge }

const SYS_W = 500
const SYS_HEAD = 46
const BLK_W = 200
const BLK_H = 52
const sysHeight = n => Math.max(210, SYS_HEAD + 24 + n * 66)

const edgeColor = c =>
  c?.schedule === 'real-time' ? '#34d399' :
  c?.schedule === 'kunlik' ? '#fbbf24' :
  c?.schedule === 'haftalik' ? '#818cf8' : '#64748b'

export default function MapV2({ me }) {
  return (
    <ReactFlowProvider>
      <MapInner me={me} />
    </ReactFlowProvider>
  )
}

function MapInner({ me }) {
  const [systems, setSystems] = useState([])
  const [stores, setStores] = useState([])
  const [conns, setConns] = useState([])
  const [focus, setFocus] = useState(null)
  const [sel, setSel] = useState(null)
  const [ctx, setCtx] = useState(null)
  const [palette, setPalette] = useState(false)
  const [popup, setPopup] = useState(null)
  const [promptDlg, setPromptDlg] = useState(null)
  const [confirmDlg, setConfirmDlg] = useState(null)
  const [undoCount, setUndoCount] = useState(0)
  const [redoCount, setRedoCount] = useState(0)
  const [nodes, setNodes, onNodesChange] = useNodesState([])
  const [edges, setEdges, onEdgesChange] = useEdgesState([])
  const rf = useReactFlow()
  const layoutRef = useRef([])
  const undoRef = useRef([])
  const redoRef = useRef([])
  const busyRef = useRef(false)
  const isAdmin = me.role === 'admin'

  const reload = useCallback(async () => {
    try {
      const [s, st, c] = await Promise.all([api.systems(), api.stores(), api.connections()])
      setSystems(s); setStores(st); setConns(c)
    } catch (e) {
      if (e.code === 401) throw e
      toast(e.message, 'error')
    }
  }, [])

  useEffect(() => { reload() }, [reload])

  // Klaviatura: Ctrl+K palette, Ctrl+Z undo, Ctrl+Shift+Z redo, Delete o'chirish
  useEffect(() => {
    const h = e => {
      const k = e.key.toLowerCase()
      if ((e.ctrlKey || e.metaKey) && k === 'k') { e.preventDefault(); setPalette(p => !p) }
      else if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo() }
      else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo() }
      else if (e.key === 'Escape') { setPalette(false); setCtx(null); setPopup(null) }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && isAdmin && sel) {
        const t = e.target.tagName
        if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return
        askDelete(sel)
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, isAdmin])

  // Layout reset (App'dagi Reset tugmasidan)
  useEffect(() => {
    const h = () => { setFocus(null); setSel(null); reload() }
    window.addEventListener('sysmap-layout-reset', h)
    return () => window.removeEventListener('sysmap-layout-reset', h)
  }, [reload])

  // ---- grafni qurish (layot) ----
  // MUHIM: bu effekt faqat ma'lumot o'zgarsa ishlaydi — tanlash (sel) uchun emas.
  // Tanlash belgilari alohida effektda qo'llaniladi (quyida), shunda har bosishda
  // butun graf qayta qurilmaydi (React Flow performance best practice).
  useEffect(() => {
    const bySys = {}
    stores.forEach(st => (bySys[st.system_id] ||= []).push(st))

    const newNodes = []
    const newEdges = []
    const rects = []

    if (!focus) {
      // --- Barcha tizimlar ko'rinishi ---
      // Konteynerlar balandligi har xil -> har bir ustunda NAVBATI BILAN joylashtiramiz
      const cols = Math.max(1, Math.ceil(systems.length / 2))
      const colY = new Array(cols).fill(60)
      systems.forEach((s, i) => {
        const col = i % cols
        let x = 60 + col * (SYS_W + 110)
        let y = colY[col]
        const count = (bySys[s.id] || []).length
        const h = sysHeight(count)
        colY[col] += h + 90
        // Saqlangan joylashuv bo'lsa — uni ishlatamiz (drag qilib saqlangan)
        if (s.pos_x || s.pos_y) { x = s.pos_x; y = s.pos_y }
        rects.push({ id: s.id, x, y, w: SYS_W, h })
        newNodes.push({
          id: 'sys-' + s.id, type: 'system', position: { x, y },
          style: { width: SYS_W, height: h },
          data: {
            system: s, count, isAdmin,
            onAddBlock: id => addBlock(id),
            onFocus: id => { setFocus(id); setSel(null) },
            onRename: (id, name) => act(() => api.updateSystem(id, { ...s, name })),
          },
        })
        ;(bySys[s.id] || []).forEach((st, j) => {
          const auto = !st.pos_x && !st.pos_y
          newNodes.push({
            id: 'blk-' + st.id, type: 'block', parentId: 'sys-' + s.id,
            position: { x: auto ? 24 : st.pos_x, y: auto ? SYS_HEAD + 16 + j * 66 : st.pos_y },
            style: { width: BLK_W, height: BLK_H },
            data: {
              block: st, isAdmin,
              onRename: (id, name) => act(() => api.updateStore(id, { ...st, name })),
            },
          })
        })
      })
    } else {
      // --- Focus: bitta tizim ichi + tashqi portalrlar ---
      const s = systems.find(x => x.id === focus)
      if (s) {
        const list = bySys[s.id] || []
        const h = sysHeight(list.length)
        newNodes.push({
          id: 'sys-' + s.id, type: 'system', position: { x: 60, y: 80 },
          style: { width: 760, height: h },
          data: {
            system: s, count: list.length, isAdmin,
            onAddBlock: id => addBlock(id),
            onFocus: () => setFocus(null),
            onRename: (id, name) => act(() => api.updateSystem(id, { ...s, name })),
          },
        })
        list.forEach((st, j) => {
          newNodes.push({
            id: 'blk-' + st.id, type: 'block', parentId: 'sys-' + s.id,
            position: { x: 24 + (j % 3) * 240, y: SYS_HEAD + 16 + Math.floor(j / 3) * 66 },
            style: { width: BLK_W, height: BLK_H },
            data: { block: st, isAdmin, onRename: (id, name) => act(() => api.updateStore(id, { ...st, name })) },
          })
        })
        systems.filter(x => x.id !== focus).forEach((os, i) => {
          newNodes.push({
            id: 'portal-' + os.id, type: 'portal', position: { x: 920, y: 90 + i * 90 },
            style: { width: 220, height: 60 },
            data: { system: os }, draggable: false,
          })
        })
      }
    }

    // strelkalar
    conns.forEach(c => {
      let src = c.from_store_id ? 'blk-' + c.from_store_id : 'sys-' + c.from_system_id
      let tgt = c.to_store_id ? 'blk-' + c.to_store_id : 'sys-' + c.to_system_id
      if (focus) {
        if (c.from_system_id !== focus) src = 'portal-' + c.from_system_id
        if (c.to_system_id !== focus) tgt = 'portal-' + c.to_system_id
      }
      if (src === tgt) return
      newEdges.push({
        id: 'e-' + c.id, source: src, target: tgt, type: 'api',
        data: { conn: c, color: edgeColor(c), onOpenConn: openConnPopup },
      })
    })

    // Field darajasidagi bog'liqliklar: field qiymati boshqa blokdan olinadi (FK/enum)
    const nodeIds = new Set(newNodes.map(n => n.id))
    stores.forEach(st => {
      const kfs = Array.isArray(st.key_fields) ? st.key_fields : []
      kfs.forEach(fl => {
        if (fl.source_store && fl.source_store !== st.id) {
          const src = 'blk-' + fl.source_store
          const tgt = 'blk-' + st.id
          if (nodeIds.has(src) && nodeIds.has(tgt)) {
            newEdges.push({
              id: 'fe-' + st.id + '-' + (fl.name || ''),
              source: src, target: tgt, type: 'fieldEdge',
              data: { label: fl.name, sourceField: fl.source_field, sourceStore: fl.source_store, targetStore: st.id },
            })
          }
        }
      })
    })

    layoutRef.current = rects
    setNodes(newNodes)
    setEdges(newEdges)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [systems, stores, conns, focus])

  // ---- tanlash belgilarini alohida qo'llash ----
  // Layot qayta qurilmaydi — faqat `selected` flaglari yangilanadi.
  useEffect(() => {
    const selConn = sel?.type === 'conn' ? conns.find(c => c.id === sel.id) : null
    setNodes(nds => nds.map(n => {
      let selected = false
      const eid = n.id.startsWith('sys-') || n.id.startsWith('blk-') ? +n.id.slice(4) : null
      if (sel && eid != null) {
        if (sel.type === 'system' && n.id === 'sys-' + sel.id) selected = true
        if (sel.type === 'block' && n.id === 'blk-' + sel.id) selected = true
      }
      if (selConn && eid != null) {
        // Bog'liqlik tanlanganda uning ikki uchidagi blok/tizim ham belgilanadi
        if (n.type === 'system') selected = selected || (selConn.from_store_id == null && selConn.from_system_id === eid) || (selConn.to_store_id == null && selConn.to_system_id === eid)
        if (n.type === 'block') selected = selected || selConn.from_store_id === eid || selConn.to_store_id === eid
      }
      if (sel?.type === 'fedge' && n.type === 'block' && (sel.source === eid || sel.target === eid)) {
        // Field darajasidagi "manba" chizig'i tanlanganda ikkala uchdagi blok belgilanadi
        selected = true
      }
      return n.selected === selected ? n : { ...n, selected }
    }))
    setEdges(eds => eds.map(e => {
      const selected = sel?.type === 'conn' && e.id === 'e-' + sel.id
      return e.selected === selected ? e : { ...e, selected }
    }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, conns, systems, stores, focus])

  // ---- amallar ----
  // Har bir o'zgarishdan oldin holat snapshot'i saqlanadi -> Ctrl+Z bilan qaytarish
  async function act(fn) {
    if (busyRef.current) return
    busyRef.current = true
    try {
      undoRef.current.push(structuredClone({ systems, stores, conns }))
      if (undoRef.current.length > 25) undoRef.current.shift()
      redoRef.current = []
      setUndoCount(undoRef.current.length); setRedoCount(0)
      await fn()
      await reload()
    } catch (e) {
      toast(e.message, 'error')
    } finally { busyRef.current = false }
  }

  async function undo() {
    if (!undoRef.current.length || busyRef.current) return
    const snap = undoRef.current.pop()
    redoRef.current.push(structuredClone({ systems, stores, conns }))
    setUndoCount(undoRef.current.length); setRedoCount(redoRef.current.length)
    await applySnapshot(snap, 'Amal qaytarildi')
  }

  async function redo() {
    if (!redoRef.current.length || busyRef.current) return
    const snap = redoRef.current.pop()
    undoRef.current.push(structuredClone({ systems, stores, conns }))
    setUndoCount(undoRef.current.length); setRedoCount(redoRef.current.length)
    await applySnapshot(snap, 'Amal qaytarildi (redo)')
  }

  // Snapshot'ni server holatiga keltirish:
  // ortiqchalar o'chiriladi, yetishmayotganlar yaratiladi, o'zgarganlar yangilanadi
  async function applySnapshot(snap, msg) {
    busyRef.current = true
    try {
      for (const c of conns) if (!snap.conns.some(x => x.id === c.id)) await api.deleteConnection(c.id)
      for (const st of stores) if (!snap.stores.some(x => x.id === st.id)) await api.deleteStore(st.id)
      for (const s of systems) if (!snap.systems.some(x => x.id === s.id)) await api.deleteSystem(s.id)
      for (const s of snap.systems) if (!systems.some(x => x.id === s.id)) await api.createSystem(s)
      for (const st of snap.stores) if (!stores.some(x => x.id === st.id)) await api.createStore2(st)
      for (const c of snap.conns) if (!conns.some(x => x.id === c.id)) await api.createConnection(c)
      for (const s of snap.systems) {
        const curS = systems.find(x => x.id === s.id)
        if (curS && JSON.stringify(curS) !== JSON.stringify(s)) await api.updateSystem(s.id, s)
      }
      for (const st of snap.stores) {
        const curSt = stores.find(x => x.id === st.id)
        if (curSt && JSON.stringify(curSt) !== JSON.stringify(st)) await api.updateStore(st.id, st)
      }
      for (const c of snap.conns) {
        const curC = conns.find(x => x.id === c.id)
        if (curC && JSON.stringify(curC) !== JSON.stringify(c)) await api.updateConnection(c.id, c)
      }
      await reload()
      toast(msg, 'ok')
    } catch (e) { toast(e.message, 'error') }
    finally { busyRef.current = false }
  }

  function addSystem() {
    setPromptDlg({
      title: '➕ Yangi tizim',
      label: 'Tizim nomi',
      placeholder: 'Masalan: 1C, Odoo, Power BI',
      onOk: async name => {
        setPromptDlg(null)
        await act(() => api.createSystem({ name, kind: 'system', color: '#22d3ee' }))
      },
    })
  }

  function addBlock(sysId) {
    setPromptDlg({
      title: '➕ Yangi blok',
      label: 'Blok nomi',
      placeholder: 'Masalan: Mahsulotlar jadvali',
      onOk: async name => {
        setPromptDlg(null)
        await act(() => api.createStore2({ system_id: sysId, name, kind: 'model' }))
      },
    })
  }

  // Delete tugmasi: tanlangan elementni o'chirish (tasdiqlash bilan)
  function askDelete(selItem) {
    const names = { system: 'tizim', block: 'blok', conn: "bog'liqlik" }
    setConfirmDlg({
      title: "🗑 O'chirish",
      message: `Tanlangan ${names[selItem.type] || 'element'} o'chirilsinmi?\n(Kerak bo'lsa Ctrl+Z bilan qaytarish mumkin)`,
      okLabel: "O'chirish",
      danger: true,
      onOk: async () => {
        setConfirmDlg(null)
        if (selItem.type === 'system') await act(() => api.deleteSystem(selItem.id))
        else if (selItem.type === 'block') await act(() => api.deleteStore(selItem.id))
        else if (selItem.type === 'conn') await act(() => api.deleteConnection(selItem.id))
        setSel(null)
      },
    })
  }

  function onConnect(params) {
    const parse = nid => {
      if (nid.startsWith('blk-')) {
        const st = stores.find(x => x.id === +nid.slice(4))
        return st ? { store: st.id, system: st.system_id } : null
      }
      if (nid.startsWith('sys-')) return { store: null, system: +nid.slice(4) }
      return null
    }
    const a = parse(params.source), b = parse(params.target)
    if (!a || !b) return
    setSel({
      type: 'conn-new',
      from_store_id: a.store, to_store_id: b.store,
      from_system_id: a.system, to_system_id: b.system,
    })
  }

  function onNodeDragStop(e, node) {
    if (node.type === 'system') {
      const s = systems.find(x => x.id === +node.id.slice(4))
      if (s) act(() => api.updateSystem(s.id, { ...s, pos_x: node.position.x, pos_y: node.position.y }))
      return
    }
    if (node.type !== 'block') return
    const st = stores.find(x => x.id === +node.id.slice(4))
    if (!st) return
    // boshqa tizim ustiga tushdimi?
    const parent = nodes.find(n => n.id === node.parentId)
    if (parent) {
      const absX = parent.position.x + node.position.x
      const absY = parent.position.y + node.position.y
      const hit = layoutRef.current.find(r =>
        r.id !== st.system_id &&
        absX >= r.x && absX <= r.x + r.w && absY >= r.y && absY <= r.y + r.h)
      if (hit) {
        act(() => api.updateStore(st.id, {
          ...st, system_id: hit.id,
          pos_x: absX - hit.x, pos_y: absY - hit.y,
        }))
        return
      }
    }
    act(() => api.updateStore(st.id, { ...st, pos_x: node.position.x, pos_y: node.position.y }))
  }

  function openConnPopup(conn, x, y) {
    setPopup({ conn, x: x ?? window.innerWidth / 2, y: y ?? 200 })
  }

  // Tanlangan elementni ekranga olib kelish (pan/zoom)
  function absPos(nid) {
    const n = nodes.find(x => x.id === nid)
    if (!n) return null
    let x = n.position.x, y = n.position.y
    if (n.parentId) {
      const p = nodes.find(m => m.id === n.parentId)
      if (p) { x += p.position.x; y += p.position.y }
    }
    return { x, y }
  }

  function centerItem(item) {
    if (!item) return
    setTimeout(() => {
      if (item.type === 'block') {
        const p = absPos('blk-' + item.id)
        if (p) rf.setCenter(p.x + 100, p.y + 26, { zoom: 1.15, duration: 500 })
      } else if (item.type === 'system') {
        const p = absPos('sys-' + item.id)
        if (p) rf.setCenter(p.x + SYS_W / 2, p.y + 150, { zoom: 0.9, duration: 500 })
      } else if (item.type === 'conn') {
        const e = edges.find(x => x.id === 'e-' + item.id)
        if (e) {
          const a = absPos(e.source), b = absPos(e.target)
          if (a && b) rf.setCenter((a.x + b.x) / 2, (a.y + b.y) / 2, { zoom: 1.1, duration: 500 })
        }
      }
    }, 60)
  }

  // Sidebar'dan tanlash: tanlash + markazlash
  function handleSelect(item) {
    setSel(item)
    centerItem(item)
  }

  function onNodeClick(e, node) {
    if (node.type === 'block') setSel({ type: 'block', id: +node.id.slice(4) })
    else if (node.type === 'system') setSel({ type: 'system', id: +node.id.slice(4) })
    else if (node.type === 'portal') { setFocus(+node.id.slice(7)); setSel(null) }
    setPopup(null)
  }

  function onEdgeClick(e, edge) {
    if (edge.data.conn) {
      setSel({ type: 'conn', id: edge.data.conn.id })
    } else if (edge.data.sourceStore && edge.data.targetStore) {
      // Field darajasidagi "manba" bog'liqligi — ikkala uchdagi blok belgilanadi
      setSel({ type: 'fedge', source: edge.data.sourceStore, target: edge.data.targetStore, field: edge.data.label, sourceField: edge.data.sourceField })
    }
  }

  function onNodeDoubleClick(e, node) {
    if (node.type === 'system' && !focus) { setFocus(+node.id.slice(4)); setSel(null) }
  }

  return (
    <div className="layout">
      <Sidebar
        systems={systems} stores={stores} conns={conns} sel={sel} isAdmin={isAdmin}
        onSelect={handleSelect} onAddBlock={addBlock} onAddSystem={addSystem}
        onExportCSV={exportCSV} onExportXLSX={exportXLSX}
      />

      <div className="canvas">
        {focus && (
          <div className="v2-crumb">
            <button className="btn btn-sm" onClick={() => { setFocus(null); setSel(null) }}>
              ← Barcha tizimlar
            </button>
            <span>›</span>
            <b>{systems.find(s => s.id === focus)?.name}</b>
          </div>
        )}
        {systems.length === 0 && isAdmin && (
          <div className="v2-empty">
            <h3>Xarita hozircha bo'sh</h3>
            <p>1. Chap paneldan <b>+ Tizim qo'shish</b> yoki Ctrl+K → "Tizim qo'shish"</p>
            <p>2. Tizim sarlavhasidagi <b>+</b> bilan blok qo'shing</p>
            <p>3. Blok chekkasidagi nuqtadan boshqa blokka tortib <b>bog'lang</b></p>
            <button className="btn btn-accent" onClick={addSystem}>+ Birinchi tizimni qo'shish</button>
          </div>
        )}
        <ReactFlow
          nodes={nodes} edges={edges}
          nodeTypes={nodeTypes} edgeTypes={edgeTypes}
          onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
          onConnect={onConnect} onNodeClick={onNodeClick} onEdgeClick={onEdgeClick}
          onNodeDragStop={onNodeDragStop} onNodeDoubleClick={onNodeDoubleClick}
          onPaneClick={() => { setSel(null); setPopup(null) }}
          onNodeContextMenu={(e, n) => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY, kind: 'node', node: n }) }}
          onEdgeContextMenu={(e, ed) => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY, kind: 'edge', edge: ed }) }}
          onPaneContextMenu={e => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY, kind: 'pane' }) }}
          fitView
          minZoom={0.2} maxZoom={2}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="#1e293b" gap={24} />
          <Controls showInteractive={false} />
          <MiniMap
            nodeColor={n => n.type === 'system' ? '#164e63' : n.type === 'block' ? '#22d3ee' : '#334155'}
            style={{ background: '#0b1120' }}
          />
          <svg style={{ position: 'absolute', width: 0, height: 0 }}>
            <defs>
              <marker id="v2-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" fill="context-stroke" />
              </marker>
              <marker id="v2-arrow-start" viewBox="0 0 10 10" refX="1" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                <path d="M10,0 L0,5 L10,10 z" fill="context-stroke" />
              </marker>
            </defs>
          </svg>
        </ReactFlow>
        {err && <div className="v2-err">{err}</div>}
      </div>

      {sel && (
        <Inspector sel={sel} systems={systems} stores={stores} conns={conns}
          act={act} onClose={() => setSel(null)} onEditSys={addBlock} onSelect={setSel} me={me} />
      )}

      {ctx && (
        <ContextMenu ctx={ctx} systems={systems} stores={stores}
          onClose={() => setCtx(null)}
          onAddSystem={addSystem} onAddBlock={addBlock}
          onSelect={setSel} onFocus={setFocus}
          act={act} />
      )}

      {palette && (
        <Palette systems={systems} stores={stores}
          onClose={() => setPalette(false)}
          onAddSystem={addSystem} onSelect={setSel} onFocus={setFocus} />
      )}

      {popup && (
        <div className="v2-modal-back" onClick={() => setPopup(null)}>
          <div className="v2-modal" onClick={e => e.stopPropagation()}>
            <div className="v2-modal-head">
              <div>
                <b>⚡ Ma'lumot almashinuv API</b>
                <div className="v2-modal-sub">
                  {sysName(systems, stores, popup.conn.from_system_id, popup.conn.from_store_id)}
                  {'  →  '}
                  {sysName(systems, stores, popup.conn.to_system_id, popup.conn.to_store_id)}
                </div>
              </div>
              <button className="v2-x" onClick={() => setPopup(null)}>✕</button>
            </div>

            <div className="v2-modal-body">
              <div className="v2-sec v2-sec-send">📤 YUBORISH (Request)</div>
              {popup.conn.api_url && (
                <div className="v2-prow"><span>URL</span><code>{popup.conn.api_url}</code></div>
              )}
              <div className="v2-prow"><span>Metod</span><b className="v2-badge-method">{popup.conn.api_method || 'GET'}</b></div>
              {popup.conn.auth_note && (
                <div className="v2-prow"><span>Auth</span><code>{popup.conn.auth_note}</code></div>
              )}
              {popup.conn.api_headers && (
                <div className="v2-prow"><span>Header'lar</span><code>{popup.conn.api_headers}</code></div>
              )}
              {popup.conn.api_body && (
                <div className="v2-prow" style={{ alignItems: 'flex-start' }}>
                  <span>Body</span>
                  <pre className="v2-body-box">{popup.conn.api_body}</pre>
                </div>
              )}
              {popup.conn.protocol && (
                <div className="v2-prow"><span>Protokol</span><b>{popup.conn.protocol}</b></div>
              )}

              <div className="v2-sec v2-sec-recv">📥 QAYTARISH (Response)</div>
              <div className="v2-prow"><span>Format</span><b>{popup.conn.format || '—'}</b></div>
              {parseRespFields(popup.conn.api_response_fields).length > 0 && (
                <div className="v2-fields-box">
                  {parseRespFields(popup.conn.api_response_fields).map((f, i) => (
                    <div key={i} className="v2-rf">
                      <code>{f.name}</code>
                      {f.note && <span> — {f.note}</span>}
                    </div>
                  ))}
                </div>
              )}
              {popup.conn.schedule && (
                <div className="v2-prow"><span>Jadval</span><b>{popup.conn.schedule}</b></div>
              )}
              {popup.conn.transform && (
                <div className="v2-prow"><span>Transform</span><b>{popup.conn.transform}</b></div>
              )}
              {popup.conn.description && (
                <div className="v2-prow"><span>Izoh</span><b>{popup.conn.description}</b></div>
              )}
            </div>

            <div className="v2-modal-foot">
              <button className="btn btn-sm" onClick={() => setPopup(null)}>Yopish</button>
              <button className="btn btn-sm btn-accent" onClick={() => { setSel({ type: 'conn', id: popup.conn.id }); setPopup(null) }}>
                ✏️ Tahrirlash
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )

  function sysName(systems, stores, sysId, storeId) {
    const s = systems.find(x => x.id === sysId)
    if (!s) return '?'
    if (!storeId) return s.name
    const st = stores.find(x => x.id === storeId)
    return s.name + ' › ' + (st?.name || '?')
  }
}

function parseRespFields(raw) {
  if (!raw) return []
  try {
    const v = typeof raw === 'string' ? JSON.parse(raw) : raw
    return Array.isArray(v) ? v : []
  } catch { return [] }
}