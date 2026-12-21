import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ArrowUpRight, CheckCircle2, ClipboardList } from 'lucide-react'
import Dialog from '../components/Dialog.jsx'
import Status from '../components/Status.jsx'
import { adminRequest } from '../data/api.js'
import { formatDate, formatMoney, orderCode, paymentLabels, paymentState, statusHistory, statusLabels } from '../data/format.js'
import { fetchProof, watchAdminOrder } from '../data/store.js'
import { useBlobUrl } from '../data/useBlobUrl.js'

const actions = {
  preparing: ['Verifikasi pembayaran', 'Cocokkan nominal dengan dana yang sudah masuk sebelum mulai meracik.', 'Dana sudah masuk'],
  rejected: ['Tolak bukti pembayaran', 'Alasan ini akan terlihat di halaman pesanan pelanggan.', 'Tolak pembayaran'],
  ready: ['Tandai siap diambil', 'Pelanggan akan melihat bahwa pesanannya sudah bisa diambil.', 'Tandai siap diambil'],
  completed: ['Konfirmasi serah terima', 'Cocokkan nota atau nomor HP pemesan sebelum menyerahkan pesanan.', 'Tandai sudah diserahkan'],
  cancelled: ['Batalkan pesanan', 'Alasan pembatalan akan tampil di halaman pesanan pelanggan.', 'Batalkan pesanan'],
}

function OrderDetail({ order }) {
  const [proofState, setProofState] = useState({ blob: null, error: '', loading: true })
  const [proofLoaded, setProofLoaded] = useState(false)
  const [proofRetry, setProofRetry] = useState(0)
  const [action, setAction] = useState(null)
  const [reason, setReason] = useState('')
  const [pickup, setPickup] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const lock = useRef(false)
  const proof = useBlobUrl(proofState.blob)
  const reasonNeeded = action === 'cancelled' || action === 'rejected'

  useEffect(() => {
    let active = true
    fetchProof(order.id).then((blob) => {
      if (active) setProofState({ blob, error: blob ? '' : 'Bukti pembayaran belum tersedia.', loading: false })
    }).catch(() => {
      if (active) setProofState({ blob: null, error: 'Bukti pembayaran gagal dimuat.', loading: false })
    })
    return () => { active = false }
  }, [order.id, proofRetry])

  function confirm(status) {
    setAction(status)
    setReason('')
    setPickup('')
    setError('')
    setNotice('')
  }

  async function change(event) {
    event.preventDefault()
    if (!action || lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    try {
      await adminRequest(`order-status/${order.id}`, { body: { previous: order.status, status: action, reason, pickup } })
      setAction(null)
      setNotice('Status pesanan tersimpan.')
    } catch (problem) {
      setError(problem.message)
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  return (
    <div className="admin-order-detail">
      <section className="admin-surface detail-record">
        <div className="panel-heading">
          <div><h2>{orderCode(order.id)}</h2><p>{formatDate(order.createdAt)} WIB</p></div>
          <Status value={order.status} />
        </div>
        <dl className="order-data">
          <div><dt>Nama pemesan</dt><dd>{order.customerName}</dd></div>
          <div><dt>Nomor HP</dt><dd>{order.phone}</dd></div>
          <div><dt>Status pembayaran</dt><dd>{paymentLabels[paymentState(order)]}</dd></div>
          {order.note && <div><dt>Catatan</dt><dd>{order.note}</dd></div>}
        </dl>
        <h3>Item pesanan</h3>
        <ul className="receipt-items">
          {order.items.map((item, index) => (
            <li key={`${item.productId}-${index}`}><span>{item.quantity} × {item.name}</span><strong>{formatMoney(item.unitPrice * item.quantity)}</strong></li>
          ))}
        </ul>
        <div className="total-line"><span>Total pembayaran</span><strong>{formatMoney(order.total)}</strong></div>
        {(order.rejectionReason || order.cancelReason) && <p className="notice notice-error">{order.rejectionReason || order.cancelReason}</p>}
        <section className="status-history" aria-label="Riwayat status">
          <h3>Riwayat status</h3>
          <ol>{statusHistory(order).reverse().map(([status, time]) => <li key={status}><strong>{statusLabels[status]}</strong><span>{formatDate(time)} WIB</span></li>)}</ol>
        </section>
      </section>
      <section className="admin-surface detail-payment" aria-labelledby="admin-proof-title">
        <div className="panel-heading">
          <div><h2 id="admin-proof-title">Bukti pembayaran</h2><p>Periksa foto dan nominal transfer.</p></div>
          {proof && <a href={proof} target="_blank" rel="noreferrer" className="text-link">Buka foto <ArrowUpRight size={16} /></a>}
        </div>
        {order.transfer && <div className="transfer-box"><strong>Rekening saat dipesan</strong><span>{order.transfer.bank} · {order.transfer.holder}</span><span>{order.transfer.accountNumber}</span></div>}
        {proofState.loading && <div className="skeleton proof-skeleton" role="status" aria-label="Memuat bukti pembayaran" />}
        {proofState.error && <div className="notice notice-error error-with-action" role="alert"><span>{proofState.error}</span><button type="button" className="button button-outline button-small" onClick={() => { setProofLoaded(false); setProofRetry((value) => value + 1) }}>Coba lagi</button></div>}
        {proof && (
          <a href={proof} target="_blank" rel="noreferrer" aria-label="Perbesar bukti pembayaran">
            <img src={proof} alt="Bukti pembayaran yang diunggah pemesan" className="proof-photo" onLoad={() => setProofLoaded(true)} onError={() => setProofState({ blob: null, error: 'Foto tidak bisa dibuka.', loading: false })} />
          </a>
        )}
        <div className="detail-actions">
          {order.status === 'pending' && <>
            <button type="button" className="button button-primary" disabled={!proofLoaded} onClick={() => confirm('preparing')}><CheckCircle2 size={18} /> Verifikasi pembayaran</button>
            <button type="button" className="button button-outline" onClick={() => confirm('rejected')}>Tolak bukti</button>
          </>}
          {order.status === 'preparing' && <button type="button" className="button button-primary" onClick={() => confirm('ready')}>Tandai siap diambil <ArrowRight size={17} /></button>}
          {order.status === 'ready' && <button type="button" className="button button-primary" onClick={() => confirm('completed')}>Konfirmasi serah terima <ArrowRight size={17} /></button>}
          {['pending', 'preparing', 'ready'].includes(order.status) && <button type="button" className="text-link danger-text" onClick={() => confirm('cancelled')}>Batalkan pesanan</button>}
        </div>
        {notice && <p role="status" className="notice notice-success">{notice}</p>}
      </section>
      {action && (
        <Dialog title={actions[action][0]} onClose={() => setAction(null)} busy={busy}>
          <form onSubmit={change} className="action-confirm" aria-busy={busy}>
            <div className="dialog-body form-stack">
              <p>{actions[action][1]}</p>
              {reasonNeeded && <label className="field">Alasan<textarea rows={3} value={reason} maxLength={200} onChange={(event) => setReason(event.target.value)} required disabled={busy} /></label>}
              {action === 'completed' && <label className="field">Kode nota atau nomor HP<input value={pickup} maxLength={30} onChange={(event) => setPickup(event.target.value)} required disabled={busy} /></label>}
              {error && <p className="notice notice-error" role="alert">{error}</p>}
            </div>
            <div className="dialog-footer">
              <button type="button" className="button button-outline" disabled={busy} onClick={() => setAction(null)}>Kembali</button>
              <button type="submit" className={`button button-${reasonNeeded ? 'danger' : 'primary'}`} disabled={busy || (reasonNeeded && reason.trim().length < 2) || (action === 'completed' && !pickup.trim())}>
                {busy ? 'Menyimpan…' : actions[action][2]}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  )
}

export default function AdminOrderDetail() {
  const { id } = useParams()
  const { state } = useLocation()
  const [result, setResult] = useState(null)
  const [retry, setRetry] = useState(0)
  const back = state?.returnTo?.startsWith('/admin/orders?') ? state.returnTo : '/admin/orders'
  const current = result?.id === id ? result : null

  useEffect(() => {
    if (!/^[A-Za-z0-9]{20}$/.test(id)) {
      setResult({ id, order: null })
      return undefined
    }
    return watchAdminOrder(id, (order) => setResult({ id, order }), () => setResult({ id, error: true }))
  }, [id, retry])

  return (
    <div className="admin-order-detail-page">
      <Link to={back} className="text-link"><ArrowLeft size={17} /> Kembali ke pesanan</Link>
      {!current && <div className="table-skeleton" role="status" aria-label="Memuat detail pesanan"><div className="skeleton" /><div className="skeleton" /></div>}
      {current?.error && <div className="notice notice-error error-with-action" role="alert"><span>Detail pesanan belum bisa dimuat.</span><button className="button button-outline" onClick={() => setRetry((value) => value + 1)}>Coba lagi</button></div>}
      {current?.order === null && <div className="admin-surface empty-panel"><ClipboardList size={29} /><h2>Pesanan tidak ditemukan</h2></div>}
      {current?.order && <OrderDetail key={id} order={current.order} />}
    </div>
  )
}
