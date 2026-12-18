import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, CheckCircle2, ClipboardList, Search } from 'lucide-react'
import Dialog from './Dialog.jsx'
import Status from './Status.jsx'
import {
  formatDate, formatMoney, nationalPhone, orderCode, statusLabels,
} from '../data/format.js'
import { changeOrderStatus, fetchProof, watchOrders, watchOrdersToday } from '../data/store.js'

const pageSize = 30
const summaryTypes = [
  ['all', 'Total pesanan'],
  ['pending', 'Menunggu verifikasi'],
  ['preparing', 'Sedang diracik'],
  ['ready', 'Siap diambil'],
  ['completed', 'Sudah diambil'],
]
const jakartaDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' })

function TodaySummary() {
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let stop = () => {}
    let timer
    function subscribe() {
      stop()
      const parts = Object.fromEntries(jakartaDate.formatToParts(new Date()).map(({ type, value }) => [type, value]))
      const start = new Date(`${parts.year}-${parts.month}-${parts.day}T00:00:00+07:00`)
      const end = new Date(start.getTime() + 86400000)
      stop = watchOrdersToday(start, end, (statuses) => {
        const counts = Object.fromEntries(summaryTypes.map(([id]) => [id, 0]))
        counts.all = statuses.length
        statuses.forEach((status) => { if (status !== 'all' && status in counts) counts[status] += 1 })
        setSummary(counts)
        setError(false)
      }, () => setError(true))
      timer = window.setTimeout(subscribe, end.getTime() - Date.now() + 100)
    }
    subscribe()
    return () => { stop(); window.clearTimeout(timer) }
  }, [])

  return (
    <section className="today-summary" aria-labelledby="today-title">
      <div className="today-heading"><h2 id="today-title">Hari ini</h2><span>WIB</span></div>
      {error ? <p className="notice" role="status">Ringkasan hari ini belum bisa dimuat.</p> : (
        <dl className="order-metrics" aria-busy={summary === null}>
          {summaryTypes.map(([id, label]) => (
            <div key={id} className={id === 'pending' ? 'metric-attention' : undefined}>
              <dt>{label}</dt><dd>{summary?.[id] ?? <span className="skeleton metric-skeleton" />}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}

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
  const lock = useRef(false)

  async function advance(status) {
    if (lock.current) return
    lock.current = true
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
      lock.current = false
      setBusy(false)
    }
  }

  return (
    <Dialog title={orderCode(order.id)} onClose={onClose} busy={busy} drawer className="order-drawer">
      <div className="dialog-body form-stack order-details">
        <div className="order-detail-header"><Status value={order.status} /><time>{formatDate(order.createdAt)}</time></div>
        <dl className="order-data">
          <div><dt>Nama pemesan</dt><dd>{order.customerName}</dd></div>
          <div><dt>Nomor HP</dt><dd>{order.phone}</dd></div>
        </dl>
        <h3>Item pesanan</h3>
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
          {proof.url && !proofError && (
            <a href={proof.url} target="_blank" rel="noreferrer" aria-label="Perbesar bukti transfer">
              <img className="proof-photo" src={proof.url} alt="Bukti transfer yang diunggah pemesan" onLoad={() => setProofLoaded(true)} onError={() => setProofError(true)} />
            </a>
          )}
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
  }).sort((first, second) => Number(second.status === 'pending') - Number(first.status === 'pending'))
  const detail = orders?.find((order) => order.id === selected)

  return (
    <div className="orders-view">
    <TodaySummary />
    <section className="admin-surface admin-panel" aria-labelledby="orders-title">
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
      {!orders && !error && <div className="table-skeleton" role="status" aria-label="Memuat pesanan"><div className="skeleton" /><div className="skeleton" /></div>}
      {visible?.length === 0 && (
        <div className="empty-panel">
          <ClipboardList size={27} strokeWidth={1.55} />
          <h3>{orders.length ? 'Pesanan tidak ditemukan' : 'Belum ada pesanan'}</h3>
          <p>{orders.length ? 'Ubah pencarian atau filter status.' : 'Pesanan baru akan muncul di sini.'}</p>
        </div>
      )}
      {visible?.length > 0 && (
        <table className="admin-table orders-table">
          <thead><tr><th scope="col">Kode pesanan</th><th scope="col">Pelanggan</th><th scope="col">Waktu</th><th scope="col">Total</th><th scope="col">Status</th><th scope="col"><span className="visually-hidden">Aksi</span></th></tr></thead>
          <tbody>
            {visible.map((order) => (
              <tr key={order.id} className={order.status === 'pending' ? 'requires-review' : undefined}>
                <td className="order-table-code">{orderCode(order.id)}</td>
                <td className="order-table-customer"><strong>{order.customerName}</strong></td>
                <td className="order-table-date">{formatDate(order.createdAt)}</td>
                <td className="order-table-total"><strong>{formatMoney(order.total)}</strong></td>
                <td className="order-table-status"><Status value={order.status} /></td>
                <td className="order-table-action"><button type="button" className="text-link" aria-label={`Lihat pesanan ${orderCode(order.id)}`} onClick={() => setSelected(order.id)}>Lihat <ArrowRight size={16} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {orders?.length === perPage && (
        <button className="button button-outline more-orders" type="button" onClick={() => setPerPage(perPage + pageSize)}>Muat pesanan sebelumnya</button>
      )}
      {detail && <OrderDetails key={detail.id} order={detail} onClose={() => setSelected(null)} />}
    </section>
    </div>
  )
}
