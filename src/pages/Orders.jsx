import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ReceiptText } from 'lucide-react'
import { useOrdering } from '../components/OrderingLayout.jsx'
import Status from '../components/Status.jsx'
import { activeStatuses, formatDate, formatMoney, orderCode } from '../data/format.js'
import { setShopPreference } from '../data/localShop.js'

export default function Orders() {
  const { orders, ordersError, refreshOrders, preferences } = useOrdering()
  const tab = preferences.ordersTab ?? 'active'
  const visible = orders?.filter(({ status }) => activeStatuses.includes(status) === (tab === 'active'))
  useEffect(() => { document.title = 'Pesanan Saya | MWS Coffee' }, [])

  return (
    <div className="shell orders-page">
      <header className="customer-page-heading">
        <h1>Pesanan Saya</h1>
        <p>Cek status dan buka nota pesanan dari peramban yang kamu gunakan untuk memesan.</p>
      </header>
      <div className="category-tabs orders-tabs" role="group" aria-label="Daftar pesanan">
        <button type="button" aria-pressed={tab === 'active'} onClick={() => setShopPreference('ordersTab', 'active')}>Pesanan Aktif</button>
        <button type="button" aria-pressed={tab === 'history'} onClick={() => setShopPreference('ordersTab', 'history')}>Riwayat Pesanan</button>
      </div>
      {ordersError && <div className="notice notice-error order-fetch-error" role="alert"><p>Pesanan belum bisa dimuat. Periksa koneksi dan coba lagi.</p><button className="button button-outline" type="button" onClick={refreshOrders}>Coba lagi</button></div>}
      {!orders && !ordersError && <div className="orders-skeleton" role="status" aria-label="Memuat pesanan"><div className="skeleton" /><div className="skeleton" /></div>}
      {visible?.length === 0 && !ordersError && (
        <div className="empty-panel flow-empty">
          <ReceiptText size={28} strokeWidth={1.5} />
          <h2>{tab === 'active' ? 'Belum ada pesanan aktif' : 'Belum ada riwayat pesanan'}</h2>
          <p>{tab === 'active' ? 'Pesanan yang sedang diproses akan muncul di sini.' : 'Nota pesanan yang sudah selesai akan muncul di sini.'}</p>
          <Link to="/menu" className="button button-primary">Jelajahi Menu <ArrowRight size={17} /></Link>
        </div>
      )}
      {visible?.length > 0 && (
        <ul className="guest-order-list">
          {visible.map((order) => (
            <li key={order.id} className="flow-panel guest-order-card">
              <div><h2>{orderCode(order.id)}</h2><time dateTime={order.createdAt}>{formatDate(order.createdAt)} WIB</time></div>
              <Status value={order.status} />
              <p>{order.items.map(({ quantity, name }) => `${quantity} × ${name}`).join(', ')}</p>
              <strong>{formatMoney(order.total)}</strong>
              <Link to={`/orders/${order.id}`} className="text-link">Lihat detail <ArrowRight size={17} /></Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
