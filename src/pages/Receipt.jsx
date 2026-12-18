import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Download, ReceiptText } from 'lucide-react'
import Brand from '../components/Brand.jsx'
import Status from '../components/Status.jsx'
import { shop } from '../data/firebase.js'
import { watchOrder } from '../data/store.js'
import { formatDate, formatMoney, orderCode, statusMessages } from '../data/format.js'
import { downloadReceipt } from '../data/receipt.js'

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
          if (!nextOrder) {
            setState('unavailable')
            return
          }
          setOrder(nextOrder)
          setState('ready')
        }, () => setState('unavailable'))
      } catch {
        if (subscribed) setState('unavailable')
      }
    }

    void load()
    return () => { subscribed = false; stop() }
  }, [id])

  return (
    <>
      <header className="site-header">
        <div className="shell header-inner simple-header"><Brand /><Link className="text-link" to="/"><ArrowLeft size={17} /> Ke beranda</Link></div>
      </header>
      <main className="receipt-layout">
        {state === 'loading' && <p className="route-loading" role="status">Membuka nota pesanan…</p>}
        {state === 'unavailable' && (
          <div className="empty-panel">
            <span className="empty-icon"><ReceiptText size={27} /></span>
            <h1>Nota belum bisa dibuka</h1>
            <p>Buka dari peramban yang digunakan saat memesan atau gunakan nota PDF yang sudah diunduh.</p>
            <Link to="/" className="button button-primary">Kembali ke beranda</Link>
          </div>
        )}
        {state === 'ready' && order && (
          <>
            <div className="receipt-heading">
              <span className="empty-icon"><ReceiptText size={26} /></span>
              <h1>{order.status === 'pending' ? 'Pesanan diterima.' : 'Nota pesananmu.'}</h1>
              <p>{statusMessages[order.status]}</p>
            </div>
            <article className="receipt-card" aria-label="Rincian nota">
              <div className="receipt-top">
                <div><small>KODE PESANAN</small><strong>{orderCode(order.id)}</strong></div>
                <Status value={order.status} />
              </div>
              <dl className="receipt-data">
                <div><dt>Nama pemesan</dt><dd>{order.customerName}</dd></div>
                <div><dt>Nomor HP</dt><dd>{order.phone}</dd></div>
                <div><dt>Waktu pemesanan</dt><dd>{formatDate(order.createdAt)}</dd></div>
                <div><dt>Pengambilan</dt><dd>Di kafe</dd></div>
              </dl>
              <ul className="receipt-items">
                {order.items.map((item, index) => (
                  <li key={`${item.productId}-${index}`}><span>{item.quantity} × {item.name}</span><span>{formatMoney(item.quantity * item.unitPrice)}</span></li>
                ))}
              </ul>
              <div className="total-line"><span>Total transfer</span><strong>{formatMoney(order.total)}</strong></div>
              {order.rejectionReason && <p className="notice notice-error">{order.rejectionReason}</p>}
            </article>
            <button className="button button-primary full" type="button" onClick={() => {
              setDownloadError(false)
              void downloadReceipt(order).catch(() => setDownloadError(true))
            }}><Download size={18} /> Unduh nota PDF</button>
            {downloadError && <p className="notice notice-error" role="alert">Nota gagal diunduh. Kamu tetap bisa menunjukkan halaman ini.</p>}
          </>
        )}
      </main>
    </>
  )
}
