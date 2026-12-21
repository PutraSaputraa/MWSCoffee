import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ShoppingBag, Trash2 } from 'lucide-react'
import ProductImage from '../components/ProductImage.jsx'
import Quantity from '../components/Quantity.jsx'
import { useOrdering } from '../components/OrderingLayout.jsx'
import { formatMoney } from '../data/format.js'

export default function Cart() {
  const { products, items, available, missing, catalogError, retryCatalog, total, transfer, changeQuantity, removeMissing } = useOrdering()
  const unavailable = items.length !== available.length || missing.length > 0
  const checkout = (className) => transfer.value && !unavailable ? (
    <Link to="/checkout" className={className}>Lanjut ke checkout <ArrowRight size={18} /></Link>
  ) : <button type="button" className={className} disabled>Lanjut ke checkout</button>
  useEffect(() => { document.title = 'Keranjang | MWS Coffee' }, [])

  return (
    <div className="shell checkout-page cart-page">
      <header className="customer-page-heading">
        <Link to="/menu" className="text-link"><ArrowLeft size={17} /> Kembali ke menu</Link>
        <h1>Keranjang</h1>
      </header>
      {!products && !catalogError && <div className="flow-loading" role="status" aria-label="Memuat keranjang"><div className="skeleton" /><div className="skeleton" /></div>}
      {catalogError && <div className="empty-panel flow-empty" role="alert"><h2>Keranjang belum bisa dimuat</h2><button className="button button-outline" onClick={retryCatalog}>Coba lagi</button></div>}
      {products && !catalogError && !items.length && !missing.length && (
        <div className="empty-panel flow-empty"><ShoppingBag size={28} strokeWidth={1.5} /><h2>Keranjang masih kosong</h2><p>Tambahkan menu favoritmu untuk mulai memesan.</p><Link to="/menu" className="button button-primary">Jelajahi Menu <ArrowRight size={17} /></Link></div>
      )}
      {products && !catalogError && (items.length > 0 || missing.length > 0) && (
        <div className="cart-page-grid">
          <section className="flow-panel cart-list-panel" aria-labelledby="cart-list-title">
            <h2 id="cart-list-title">Item pesanan</h2>
            <ul className="cart-page-items">
              {items.map((item) => (
                <li key={item.id} className="cart-page-line">
                  <ProductImage product={item} alt="" width="80" height="80" />
                  <div className="cart-page-item-info">
                    <strong>{item.name}</strong><span>{formatMoney(item.unitPrice)} per item</span>
                    {item.active
                      ? <Quantity name={item.name} value={item.quantity} onChange={(delta) => changeQuantity(item.id, delta)} />
                      : <span className="unavailable-text">Tidak tersedia</span>}
                  </div>
                  <div className="cart-page-item-end">
                    {item.active && <strong>{formatMoney(item.quantity * item.unitPrice)}</strong>}
                    <button className="icon-button plain" type="button" aria-label={`Hapus ${item.name}`} onClick={() => changeQuantity(item.id, -item.quantity)}><Trash2 size={18} /></button>
                  </div>
                </li>
              ))}
            </ul>
            {missing.length > 0 && (
              <div className="notice cart-missing" role="status">
                <p>Ada item yang sudah dihapus dari menu.</p>
                <button type="button" className="text-link" onClick={removeMissing}>Hapus item tersebut</button>
              </div>
            )}
          </section>
          <aside className="flow-panel cart-page-total">
            <h2>Ringkasan pesanan</h2>
            <div className="total-line"><span>Subtotal</span><strong>{formatMoney(total)}</strong></div>
            <div className="total-line"><strong>Total pembayaran</strong><strong>{formatMoney(total)}</strong></div>
            {unavailable && <p className="notice">Hapus item yang tidak tersedia sebelum checkout.</p>}
            {!transfer.value && <p className="notice">{transfer.value === undefined ? 'Memuat rekening pembayaran…' : 'Rekening pembayaran belum tersedia.'}</p>}
            {checkout('button button-primary full cart-desktop-action')}
          </aside>
          <div className="cart-phone-action">
            <div className="total-line"><span>Total pembayaran</span><strong>{formatMoney(total)}</strong></div>
            {checkout('button button-primary full')}
          </div>
        </div>
      )}
    </div>
  )
}
