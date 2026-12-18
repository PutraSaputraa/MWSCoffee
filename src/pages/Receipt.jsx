import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Check, Download, ReceiptText } from 'lucide-react'
import CopyButton from '../components/CopyButton.jsx'
import PageHeader from '../components/PageHeader.jsx'
import Status from '../components/Status.jsx'
import { shop } from '../data/firebase.js'
import { watchOrder } from '../data/store.js'
import { formatDate, formatMoney, orderCode, statusMessages } from '../data/format.js'
import { downloadReceipt } from '../data/receipt.js'

const trackingSteps = [
  ['pending', 'Verifikasi pembayaran'],
  ['preparing', 'Pesanan diracik'],
  ['ready', 'Siap diambil'],
  ['completed', 'Pesanan diserahkan'],
]

function Tracking({ order }) {
  const rejected = order.status === 'rejected'
  const current = trackingSteps.findIndex(([status]) => status === order.status)
  return (
    <section className="flow-panel tracking-panel" aria-labelledby="tracking-title">
      <div className="tracking-heading"><h2 id="tracking-title">Progres pesanan</h2><Status value={order.status} /></div>
      <p className="tracking-message" role="status">{statusMessages[order.status]}</p>
      {order.rejectionReason && <p className="notice notice-error">{order.rejectionReason}</p>}
      <ol className="tracking-list">
        {trackingSteps.map(([status, label], index) => {
          const done = !rejected && (order.status === 'completed' || index < current)
          const active = index === current || (rejected && index === 0)
          return (
            <li key={status} aria-current={active ? 'step' : undefined} className={`${done ? 'is-done' : ''} ${active ? 'is-current' : ''}`}>
              <span className="tracking-dot" aria-hidden="true">{done && <Check size={13} />}</span>
              <div><strong>{label}</strong>{active && <small>{rejected ? 'Bukti ditolak' : done ? 'Selesai' : 'Status sekarang'}</small>}</div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

export default function Receipt() {
  const { id } = useParams()
  const [order, setOrder] = useState(null)
  const [state, setState] = useState('loading')
  const [downloadError, setDownloadError] = useState(false)

  useEffect(() => {
    document.title = 'Nota pesanan | MWS Coffee'
    window.scrollTo(0, 0)
    let subscribed = true
    let stop = () => {}

    async function load() {
      try {
        await shop.auth.authStateReady()
        if (!subscribed) return
        if (!shop.auth.currentUser || !/^[a-zA-Z0-9]{20}$/.test(id)) {
          setState('unavailable')
          return
        }
        stop = watchOrder(id, (nextOrder) => {
          setOrder(nextOrder)
          setState(nextOrder ? 'ready' : 'unavailable')
        }, () => setState('unavailable'))
      } catch {
        if (subscribed) setState('unavailable')
      }
    }

    void load()
    return () => { subscribed = false; stop() }
  }, [id])

  async function savePdf() {
    setDownloadError(false)
    try {
      await downloadReceipt(order)
    } catch {
      setDownloadError(true)
    }
  }

  return (
    <>
      <PageHeader />
      <main className="shell receipt-layout">
        {state === 'loading' && <div className="flow-loading" role="status" aria-label="Memuat nota pesanan"><div className="skeleton" /><div className="skeleton" /></div>}
        {state === 'unavailable' && (
          <div className="empty-panel flow-empty">
            <ReceiptText size={28} strokeWidth={1.4} />
            <h1>Nota belum bisa dibuka</h1>
            <p>Buka dari peramban yang digunakan saat memesan atau gunakan nota PDF yang sudah diunduh.</p>
            <Link to="/" className="button button-primary">Kembali ke beranda</Link>
          </div>
        )}
        {state === 'ready' && order?.id === id && (
          <>
            <header className="flow-heading receipt-heading">
              <h1>{order.status === 'pending' ? 'Pesanan diterima' : 'Nota pesanan'}</h1>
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
                  <div><dt>Waktu pemesanan</dt><dd>{formatDate(order.createdAt)}</dd></div>
                  <div><dt>Pengambilan</dt><dd>Di MWS Coffee</dd></div>
                </dl>
                <ul className="receipt-items">
                  {order.items.map((item, index) => (
                    <li key={`${item.productId}-${index}`}><span>{item.quantity} × {item.name}</span><strong>{formatMoney(item.quantity * item.unitPrice)}</strong></li>
                  ))}
                </ul>
                <div className="total-line"><span>Total transfer</span><strong>{formatMoney(order.total)}</strong></div>
              </article>
              <Tracking order={order} />
            </div>
            {downloadError && <p className="notice notice-error" role="alert">Nota gagal diunduh. Kamu bisa menunjukkan halaman ini saat mengambil pesanan.</p>}
          </>
        )}
      </main>
    </>
  )
}
