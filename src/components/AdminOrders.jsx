import { useEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight, CheckCircle2, ClipboardList, Search } from 'lucide-react'
import Dialog from './Dialog.jsx'
import Status from './Status.jsx'
import {
  formatDate, formatMoney, nationalPhone, orderCode, statusLabels,
} from '../data/format.js'
import { changeOrderStatus, fetchProof, watchOrders } from '../data/store.js'

const pageSize = 30

function useProof(id) {
  const [state, setState] = useState({ status: 'loading', url: '' })

  useEffect(() => {
    let mounted = true
    let url
    fetchProof(id)
      .then((blob) => {
        if (!mounted) return
        if (!blob) {
          setState({ status: 'missing', url: '' })
          return
        }
        url = URL.createObjectURL(blob)
        setState({ status: 'ready', url })
      })
      .catch(() => {
        if (mounted) setState({ status: 'error', url: '' })
      })

    return () => {
      mounted = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [id])

  return state
}

function OrderDetails({ order, onClose }) {
  const proof = useProof(order.id)
  const [proofLoaded, setProofLoaded] = useState(false)
  const [proofError, setProofError] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [pickup, setPickup] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function advance(status) {
    setBusy(true)
    setError('')
    try {
      await changeOrderStatus(order, status, {
        rejectionReason: status === 'rejected' ? reason.trim() : '',
        pickup,
      })
    } catch (problem) {
      setError(problem.code
        ? 'Status belum tersimpan. Periksa koneksi dan coba kembali.'
        : problem.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog title={orderCode(order.id)} onClose={onClose} busy={busy} drawer>
      <div className="dialog-body form-stack order-details">
        <div className="order-detail-header"><Status value={order.status} /><time>{formatDate(order.createdAt)}</time></div>
        <dl className="receipt-data">
          <div><dt>Nama pemesan</dt><dd>{order.customerName}</dd></div>
          <div><dt>Nomor HP</dt><dd>{order.phone}</dd></div>
        </dl>
        <ul className="receipt-items">
          {order.items.map((item, index) => (
            <li key={`${item.productId}-${index}`}><span>{item.quantity} × {item.name}</span><span>{formatMoney(item.unitPrice * item.quantity)}</span></li>
          ))}
        </ul>
        <div className="total-line"><span>Total transfer</span><strong>{formatMoney(order.total)}</strong></div>
        <div className="transfer-box">
          <strong>Rekening saat dipesan</strong>
          <span>{order.transfer.bank} · {order.transfer.holder}</span>
          <span>{order.transfer.accountNumber}</span>
        </div>
        <div className="proof-section">
          <div className="proof-heading">
            <h3>Bukti transfer</h3>
            {proof.url && !proofError && <a className="text-link" href={proof.url} target="_blank" rel="noreferrer">Buka foto <ArrowUpRight size={16} /></a>}
          </div>
          {proof.status === 'loading' && <p role="status">Memuat bukti…</p>}
          {(proof.status === 'error' || proof.status === 'missing' || proofError) && <p className="notice notice-error" role="alert">Bukti transfer belum bisa dibuka.</p>}
          {proof.url && !proofError && <img className="proof-photo" src={proof.url} alt="Bukti transfer yang diunggah pemesan" onLoad={() => setProofLoaded(true)} onError={() => setProofError(true)} />}
        </div>
        {order.status === 'pending' && !rejecting && <p className="notice">Cocokkan nominal dan dana yang benar-benar masuk sebelum mulai meracik.</p>}
        {order.status === 'pending' && rejecting && (
          <label className="field">Alasan penolakan
            <textarea rows={2} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={200} disabled={busy} />
            <small>Alasan ini akan terlihat pada nota online pembeli.</small>
          </label>
        )}
        {order.status === 'ready' && (
          <label className="field">Kode nota atau nomor HP
            <input value={pickup} onChange={(event) => setPickup(event.target.value)} maxLength={30} placeholder="Masukkan kode atau nomor dari pembeli" disabled={busy} />
          </label>
        )}
        {order.rejectionReason && <p className="notice notice-error">{order.rejectionReason}</p>}
        {error && <p className="notice notice-error" role="alert">{error}</p>}
      </div>
      {['pending', 'preparing', 'ready'].includes(order.status) && (
        <div className="dialog-footer order-detail-actions">
          {order.status === 'pending' && !rejecting && (
            <>
              <button type="button" className="button button-primary full" disabled={busy || !proofLoaded || proofError} onClick={() => advance('preparing')}><CheckCircle2 size={18} /> Dana sudah masuk</button>
              <button type="button" className="button button-outline full" disabled={busy} onClick={() => setRejecting(true)}>Tolak bukti</button>
            </>
          )}
          {order.status === 'pending' && rejecting && (
            <>
              <button type="button" className="button button-danger full" disabled={busy || reason.trim().length < 2} onClick={() => advance('rejected')}>Simpan penolakan</button>
              <button type="button" className="button button-outline full" disabled={busy} onClick={() => { setRejecting(false); setError('') }}>Batal</button>
            </>
          )}
          {order.status === 'preparing' && <button type="button" className="button button-primary full" disabled={busy} onClick={() => advance('ready')}>Tandai siap diambil <ArrowRight size={17} /></button>}
          {order.status === 'ready' && <button type="button" className="button button-primary full" disabled={busy || !pickup.trim()} onClick={() => advance('completed')}>Tandai sudah diserahkan <ArrowRight size={17} /></button>}
        </div>
      )}
    </Dialog>
  )
}

export default function AdminOrders() {
  const [orders, setOrders] = useState(null)
  const [perPage, setPerPage] = useState(pageSize)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [selected, setSelected] = useState(null)

  useEffect(() => watchOrders(perPage, (nextOrders) => {
    setOrders(nextOrders)
    setError('')
  }, () => setError('Pesanan belum bisa dimuat. Coba muat ulang halaman.')), [perPage])

  const needle = search.trim().toLowerCase()
  const phone = nationalPhone(needle)
  const visible = orders?.filter((order) => {
    const matchesStatus = status === 'all' || order.status === status
    const matchesText = !needle || order.customerName.toLowerCase().includes(needle)
      || orderCode(order.id).toLowerCase().includes(needle)
      || (phone.length >= 3 && order.phone.includes(phone))
    return matchesStatus && matchesText
  })
  const detail = orders?.find((order) => order.id === selected)

  return (
    <section className="admin-panel" aria-labelledby="orders-title">
      <div className="panel-heading">
        <div><h2 id="orders-title">Pesanan masuk</h2><p>Cek bukti dan perbarui status sampai pesanan diserahkan.</p></div>
      </div>
      <div className="orders-filters">
        <label className="search-field">
          <Search size={18} />
          <input aria-label="Cari pesanan dalam daftar" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama, kode, atau nomor HP" />
        </label>
        <select aria-label="Filter status pesanan" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="all">Semua status</option>
          {Object.entries(statusLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {!orders && !error && <p className="panel-status" role="status">Memuat pesanan…</p>}
      {visible?.length === 0 && (
        <div className="empty-panel">
          <span className="empty-icon"><ClipboardList size={25} /></span>
          <h3>{orders.length ? 'Pesanan tidak ditemukan' : 'Belum ada pesanan'}</h3>
          <p>{orders.length ? 'Ubah pencarian atau filter status.' : 'Pesanan baru akan muncul di sini.'}</p>
        </div>
      )}
      {visible?.length > 0 && (
        <ul className="admin-orders">
          {visible.map((order) => (
            <li key={order.id}>
              <button type="button" className="admin-order" onClick={() => setSelected(order.id)}>
                <span className="admin-order-main"><strong>{order.customerName}</strong><span>{orderCode(order.id)} · {formatDate(order.createdAt)}</span></span>
                <Status value={order.status} />
                <strong className="admin-order-total">{formatMoney(order.total)}</strong>
                <ArrowRight className="admin-order-arrow" size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {orders?.length === perPage && (
        <button className="button button-outline more-orders" type="button" onClick={() => setPerPage(perPage + pageSize)}>Muat pesanan sebelumnya</button>
      )}
      {detail && <OrderDetails key={detail.id} order={detail} onClose={() => setSelected(null)} />}
    </section>
  )
}
