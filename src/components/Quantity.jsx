import { Minus, Plus } from 'lucide-react'
import { MAX_QUANTITY } from '../data/format.js'

export default function Quantity({ name, value, onChange }) {
  return (
    <div className="quantity" role="group" aria-label={`Jumlah ${name}`}>
      <button type="button" aria-label={`Kurangi ${name}`} onClick={() => onChange(-1)}><Minus size={15} /></button>
      <span key={value} className="quantity-value" aria-live="polite">{value}</span>
      <button type="button" aria-label={`Tambah ${name}`} onClick={() => onChange(1)} disabled={value >= MAX_QUANTITY}><Plus size={15} /></button>
    </div>
  )
}
