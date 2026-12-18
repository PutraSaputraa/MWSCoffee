import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ShoppingBag, Trash2 } from 'lucide-react'
import Dialog from './Dialog.jsx'
import ProductImage from './ProductImage.jsx'
import Quantity from './Quantity.jsx'
import { formatMoney } from '../data/format.js'

export default function CartDrawer({ items, count, total, paymentConfig, catalogError, onQuantity, onClose, onCheckout }) {
  const [exiting, setExiting] = useState([])
  const timers = useRef(new Set())

  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), [])

  function remove(item, index) {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setExiting((previous) => [...previous, { item, index }])
      const timer = window.setTimeout(() => {
        setExiting((previous) => previous.filter((row) => row.item.id !== item.id))
        timers.current.delete(timer)
      }, 175)
      timers.current.add(timer)
    }
    onQuantity(item.id, -item.quantity)
  }

  const rows = items.map((item) => ({ item, leaving: false }))
  for (const entry of exiting) rows.splice(entry.index, 0, { item: entry.item, leaving: true })

  return (
    <Dialog title="Keranjang" drawer onClose={onClose} className="cart-drawer">
      <div className="dialog-body cart-body">
        {rows.length ? (
          <>
            <p className="cart-caption">{count} item untuk diambil di kafe</p>
            <ul className="cart-list">
              {rows.map(({ item, leaving }, index) => (
                <li key={item.id} className={leaving ? 'cart-row is-leaving' : 'cart-row'} inert={leaving || undefined} aria-hidden={leaving || undefined}>
                  <ProductImage product={item} alt="" width="76" height="86" />
                  <div className="cart-item">
                    <strong>{item.name}</strong>
                    <span>{formatMoney(item.unitPrice)} / item</span>
                    <Quantity name={item.name} value={item.quantity} onChange={(delta) => {
                      if (item.quantity + delta === 0) remove(item, index)
                      else onQuantity(item.id, delta)
                    }} />
                  </div>
                  <div className="cart-item-end">
                    <button type="button" className="icon-button plain" aria-label={`Hapus ${item.name}`} onClick={() => remove(item, index)}><Trash2 size={18} /></button>
                    <strong>{formatMoney(item.unitPrice * item.quantity)}</strong>
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className="empty-panel cart-empty">
            <ShoppingBag size={30} strokeWidth={1.35} />
            <h3>Keranjang masih kosong</h3>
            <p>Pilih kopi atau pastry favoritmu dari menu.</p>
            <a href="#menu" className="button button-primary" onClick={onClose}>Jelajahi menu <ArrowRight size={17} /></a>
          </div>
        )}
      </div>
      {items.length > 0 && (
        <div className="dialog-footer cart-summary">
          <div className="total-line"><span>Total pesanan</span><strong aria-live="polite">{formatMoney(total)}</strong></div>
          {paymentConfig.value === null && !paymentConfig.error && <p className="notice">Rekening pembayaran kafe belum tersedia.</p>}
          {(paymentConfig.error || catalogError) && <p className="notice notice-error" role="alert">Data pemesanan gagal dimuat.</p>}
          <button type="button" className="button button-primary full" onClick={onCheckout} disabled={!paymentConfig.value || catalogError}>
            {paymentConfig.value === undefined ? 'Memuat pembayaran…' : 'Lanjut ke pembayaran'} <ArrowRight size={18} />
          </button>
        </div>
      )}
    </Dialog>
  )
}
