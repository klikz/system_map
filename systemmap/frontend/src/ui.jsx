// ui.jsx — kichik UI kit: toast xabarlar + prompt/confirm dialoglar
// (window.alert/prompt/confirm o'rniga — qulayroq va validatsiyali)
import { useEffect, useRef, useState } from 'react'

// ---------- Toast ----------
let seq = 0
const listeners = new Set()

// toast('Xato!', 'error') — istalgan joyadan chaqiriladi
export function toast(message, type = 'info') {
  const item = { id: ++seq, message: String(message), type }
  listeners.forEach(f => f(item))
}

export function Toasts() {
  const [items, setItems] = useState([])
  useEffect(() => {
    const add = item => {
      setItems(xs => [...xs.slice(-4), item])
      setTimeout(() => setItems(xs => xs.filter(x => x.id !== item.id)), 3800)
    }
    listeners.add(add)
    return () => listeners.delete(add)
  }, [])
  if (!items.length) return null
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map(i => (
        <div key={i.id} className={'toast toast-' + i.type}>
          <span>{i.type === 'error' ? '⛔ ' : i.type === 'ok' ? '✅ ' : 'ℹ️ '}{i.message}</span>
          <button className="toast-x" onClick={() => setItems(xs => xs.filter(x => x.id !== i.id))}>✕</button>
        </div>
      ))}
    </div>
  )
}

// ---------- Modal (umumiy) ----------
function Modal({ title, children, onClose, foot }) {
  return (
    <div className="v2-modal-back" onClick={onClose}>
      <div className="v2-modal v2-dlg" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="v2-modal-head">
          <b>{title}</b>
          <button className="v2-x" onClick={onClose} aria-label="Yopish">✕</button>
        </div>
        <div className="v2-modal-body">{children}</div>
        {foot && <div className="v2-modal-foot">{foot}</div>}
      </div>
    </div>
  )
}

// ---------- Prompt (nom kiritish) ----------
export function PromptDialog({ title, label, defaultValue = '', placeholder, onOk, onCancel }) {
  const [v, setV] = useState(defaultValue)
  const ref = useRef(null)
  useEffect(() => { ref.current?.focus(); ref.current?.select() }, [])
  function submit() {
    const t = v.trim()
    if (!t) return
    onOk(t)
  }
  return (
    <Modal title={title} onClose={onCancel}
      foot={<>
        <button className="btn btn-sm" onClick={onCancel}>Bekor qilish</button>
        <button className="btn btn-sm btn-accent" disabled={!v.trim()} onClick={submit}>OK</button>
      </>}>
      <label>{label}</label>
      <input ref={ref} value={v} placeholder={placeholder}
        onChange={e => setV(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter') { e.preventDefault(); submit() }
          if (e.key === 'Escape') onCancel()
        }} />
    </Modal>
  )
}

// ---------- Confirm (tasdiqlash) ----------
export function ConfirmDialog({ title, message, okLabel = 'Ha, davom et', danger, onOk, onCancel }) {
  return (
    <Modal title={title} onClose={onCancel}
      foot={<>
        <button className="btn btn-sm" onClick={onCancel}>Bekor qilish</button>
        <button className={'btn btn-sm ' + (danger ? 'btn-danger' : 'btn-accent')} onClick={onOk}>{okLabel}</button>
      </>}>
      <div style={{ fontSize: 13, lineHeight: 1.6 }}>{message}</div>
    </Modal>
  )
}