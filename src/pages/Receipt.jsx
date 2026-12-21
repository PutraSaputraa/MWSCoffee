import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Download, MapPin, ReceiptText } from 'lucide-react'
import CopyButton from '../components/CopyButton.jsx'
import Status from '../components/Status.jsx'
import { useOrdering } from '../components/OrderingLayout.jsx'
import { getGuestOrder } from '../data/api.js'
import { formatDate, formatMoney, orderCode, paymentLabels, paymentState, statusHistory, statusLabels, statusMessages } from '../data/format.js'
import { downloadReceipt } from '../data/receipt.js'

const steps = [
  ['pending', 'Menunggu verifikasi pembayaran'],
  ['verified', 'Pembayaran terverifikasi'],
  ['preparing', 'Sedang diracik'],
  ['ready', 'Siap diambil'],
  ['completed', 'Sudah diambil'],
]

function Tracking({ order }) {
  const current = steps.findIndex(([status]) => status === order.status)
  const stopped = ['rejected', 'cancelled'].includes(order.status)
  const verified = paymentState(order) === 'verified' || Boolean(order.timeline?.preparing)
  return (
    <section className="flow-panel tracking-panel" aria-labelledby="tracking-title">
      <div className="tracking-heading"><h2 id="tracking-title">Progres pesanan</h2><Status value={order.status} /></div>
      <p className="tracking-message" role="status">{statusMessages[order.status]}</p>
      {(order.rejectionReason || order.cancelReason) && <p className="notice notice-error">{order.rejectionReason || order.cancelReason}</p>}
      <ol className="tracking-list">
        {steps.map(([status, label], index) => {
          const done = stopped ? (status === 'verified' && verified) || Boolean(order.timeline?.[status])
            : index < current || order.status === 'completed'
          const active = !stopped && index === current
          return (
            <li key={status} aria-current={active ? 'step' : undefined} className={`${done ? 'is-done' : ''} ${active ? 'is-current' : ''}`}>
              <span className="tracking-dot" aria-hidden="true">{done && <Check size={13} />}</span>
              <div><strong>{label}</strong>{active && <small>{done ? 'Selesai' : 'Status sekarang'}</small>}</div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

export default function Receipt() {
  const { id } = useParams()
  const { orderRevision } = useOrdering()
  const [response, setResponse] = useState(null)
  const [retry, setRetry] = useState(0)
  const [downloadError, setDownloadError] = useState(false)
  const result = response?.id === id ? response : null
  const order = result?.order

  useEffect(() => {
    document.title = 'Detail pesanan | MWS Coffee'
  }, [])

  useEffect(() => {
    let live = true
    getGuestOrder(id).then((data) => {
      if (live) setResponse({ id, order: data, missing: !data })
    }).catch((error) => {
      if (live) setResponse((previous) => ({
        id, order: error.status === 404 ? null : previous?.id === id ? previous.order : null,
        missing: error.status === 404, error: error.status !== 404,
      }))
    })
    return () => { live = false }
  }, [id, orderRevision, retry])

  async function savePdf() {
    setDownloadError(false)
    try { await downloadReceipt(order) } catch { setDownloadError(true) }
  }

  return (
    <div className="shell receipt-layout">
      <Link to="/orders" className="text-link back-to-orders"><ArrowLeft size={17} /> Pesanan Saya</Link>
      {!result && <div className="flow-loading" role="status" aria-label="Memuat nota pesanan"><div className="skeleton" /><div className="skeleton" /></div>}
      {result?.missing && (
        <div className="empty-panel flow-empty">
          <ReceiptText size={28} strokeWidth={1.4} /><h1>Nota belum bisa dibuka</h1>
          <p>Buka dari peramban yang digunakan saat memesan atau gunakan nota PDF yang sudah diunduh.</p>
          <Link to="/orders" className="button button-primary">Kembali ke pesanan</Link>
        </div>
      )}
      {result?.error && <div className="notice notice-error order-fetch-error" role="alert"><p>Detail pesanan belum bisa diperbarui.</p><button type="button" className="button button-outline" onClick={() => setRetry((value) => value + 1)}>Coba lagi</button></div>}
      {order && (
        <>
          <header className="flow-heading receipt-heading">
            <h1>{order.status === 'pending' ? 'Pesanan diterima' : 'Detail pesanan'}</h1>
            <button className="button button-outline" type="button" onClick={savePdf}><Download size={18} /> Unduh nota PDF</button>
          </header>
          <div className="receipt-columns">
            <article className="flow-panel receipt-card" aria-labelledby="receipt-order-title">
              <div className="receipt-top">
                <div><span>Kode pesanan</span><h2 id="receipt-order-title">{orderCode(order.id)}</h2></div>
                <CopyButton label="Salin kode pesanan" value={orderCode(order.id)} />
              </div>
              <dl className="order-data">
                <div><dt>Nama pemesan</dt><dd>{order.customerName}</dd></div>
                <div><dt>Nomor HP</dt><dd>{order.phone}</dd></div>
                <div><dt>Waktu pemesanan</dt><dd>{formatDate(order.createdAt)} WIB</dd></div>
                <div><dt>Pembayaran</dt><dd>{paymentLabels[paymentState(order)]}</dd></div>
              </dl>
              <ul className="receipt-items">
                {order.items.map((item, index) => (
                  <li key={`${item.productId}-${index}`}><span>{item.quantity} × {item.name}</span><strong>{formatMoney(item.unitPrice * item.quantity)}</strong></li>
                ))}
              </ul>
              {order.note && <p className="customer-note">{order.note}</p>}
              <div className="total-line"><span>Total pembayaran</span><strong>{formatMoney(order.total)}</strong></div>
              <div className="receipt-pickup"><MapPin size={19} aria-hidden="true" /><div><strong>Pengambilan di MWS Coffee</strong><p>Ketika pesanan siap, tunjukkan nota ini atau nomor HP pemesan.</p></div></div>
            </article>
            <div className="receipt-progress-column">
              <Tracking order={order} />
              <section className="flow-panel status-history" aria-labelledby="history-title">
                <h2 id="history-title">Riwayat status</h2>
                <ol>{statusHistory(order).reverse().map(([status, time]) => <li key={status}><strong>{statusLabels[status]}</strong><time dateTime={time}>{formatDate(time)} WIB</time></li>)}</ol>
              </section>
            </div>
          </div>
        </>
      )}
      {downloadError && <p className="notice notice-error" role="alert">Nota gagal diunduh. Tunjukkan halaman ini saat mengambil pesanan.</p>}
    </div>
  )
}
