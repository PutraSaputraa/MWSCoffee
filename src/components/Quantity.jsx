import { useLayoutEffect, useRef } from 'react'
import { Minus, Plus } from 'lucide-react'
import { MAX_QUANTITY } from '../data/format.js'

export default function Quantity({ name, value, onChange, emptyLabel }) {
  const addButton = useRef(null)
  const restoreFocus = useRef(false)
  const empty = value === 0

  useLayoutEffect(() => {
    if (empty && restoreFocus.current) {
      restoreFocus.current = false
      addButton.current?.focus({ preventScroll: true })
    }
  }, [empty])

  function decrease(event) {
    restoreFocus.current = value === 1 && document.activeElement === event.currentTarget
    onChange(-1)
  }

  return (
    <div className={empty ? 'quantity-empty' : 'quantity'} role="group" aria-label={`Jumlah ${name}`}>
      {!empty && <button type="button" aria-label={`Kurangi ${name}`} onClick={decrease}><Minus size={15} aria-hidden="true" /></button>}
      <span className={empty ? 'visually-hidden' : 'quantity-value'} aria-live="polite" aria-atomic="true">
        <span key={value} className="quantity-number">{value}</span>
      </span>
      <button ref={addButton} type="button" className={empty ? 'product-add' : undefined}
        aria-label={`Tambah ${name}`} onClick={() => onChange(1)} disabled={value >= MAX_QUANTITY}>
        {empty && emptyLabel && <span>{emptyLabel}</span>}
        <Plus size={empty ? 19 : 15} strokeWidth={1.8} aria-hidden="true" />
      </button>
    </div>
  )
}
