import { useEffect, useId, useRef, useState } from 'react'
import { X } from 'lucide-react'

export default function Dialog({ title, children, onClose, busy = false, drawer = false, className = '' }) {
  const ref = useRef(null)
  const timer = useRef(null)
  const titleId = useId()
  const [closing, setClosing] = useState(false)

  useEffect(() => {
    const dialog = ref.current
    const previousOverflow = document.body.style.overflow
    const previousFocus = document.activeElement
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    dialog.querySelector('h2')?.focus({ preventScroll: true })
    return () => {
      window.clearTimeout(timer.current)
      dialog.close()
      document.body.style.overflow = previousOverflow
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true })
    }
  }, [])

  function close() {
    if (busy || timer.current !== null) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onClose()
      return
    }
    setClosing(true)
    timer.current = window.setTimeout(onClose, drawer ? 265 : 180)
  }

  function cancel(event) {
    event.preventDefault()
    close()
  }

  return (
    <dialog
      ref={ref}
      className={`dialog ${drawer ? 'drawer' : ''} ${closing ? 'is-closing' : ''} ${className}`}
      aria-labelledby={titleId}
      onCancel={cancel}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <div className="dialog-frame">
        <header className="dialog-header">
          <h2 id={titleId} tabIndex={-1}>{title}</h2>
          <button type="button" className="icon-button plain" aria-label="Tutup" onClick={close} disabled={busy}>
            <X size={21} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
