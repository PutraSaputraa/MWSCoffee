import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ClipboardList, RefreshCw, Search } from 'lucide-react'
import Status from './Status.jsx'
import { useAdminData } from './AdminLayout.jsx'
import { formatDate, formatMoney, orderCode, statusLabels } from '../data/format.js'
import { jakartaDay } from '../data/period.js'

const filters = [['all', 'Semua'], ...Object.entries(statusLabels)]

export default function AdminOrders() {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const [search, setSearch] = useState(params.get('q') ?? '')
  const { data, error, loading, retry } = useAdminData('orders', params)
  const status = params.get('status') ?? 'all'

  function change(key, value) {
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      if (value) next.set(key, value)
      else next.delete(key)
      if (key !== 'page') next.delete('page')
      return next
    }, { replace: true })
  }

  useEffect(() => {
    const current = params.get('q') ?? ''
    if (search.trim() === current) return undefined
    const timer = setTimeout(() => {
      setParams((previous) => {
        const next = new URLSearchParams(previous)
        if (search.trim()) next.set('q', search.trim())
        else next.delete('q')
        next.delete('page')
        return next
      }, { replace: true })
    }, 275)
    return () => clearTimeout(timer)
  }, [search, params, setParams])

  return (
    <section className="admin-surface admin-panel admin-orders-page" aria-labelledby="orders-title">
      <div className="panel-heading">
        <div><h2 id="orders-title">Daftar pesanan</h2><p>Cari pesanan, periksa pembayaran, dan perbarui status.</p></div>
        <button type="button" className="button button-outline button-small" onClick={retry}><RefreshCw size={16} aria-hidden="true" /> Segarkan</button>
      </div>
      <div className="order-filter-tabs" role="group" aria-label="Status pesanan">
        {filters.map(([id, label]) => (
          <button type="button" key={id} aria-pressed={status === id} onClick={() => change('status', id === 'all' ? '' : id)}>
            {label}{data && <span>{data.counts[id]}</span>}
          </button>
        ))}
      </div>
      <div className="admin-order-filters">
        <label className="search-field">
          <Search size={19} aria-hidden="true" /><span className="visually-hidden">Cari pesanan</span>
          <input type="search" value={search} maxLength={100} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama, kode, atau nomor HP" />
        </label>
        <label className="field date-filter">Dari tanggal
          <input type="date" value={params.get('from') ?? ''} max={params.get('to') || jakartaDay()} onChange={(event) => change('from', event.target.value)} />
        </label>
        <label className="field date-filter">Sampai tanggal
          <input type="date" value={params.get('to') ?? ''} min={params.get('from') || undefined} max={jakartaDay()} onChange={(event) => change('to', event.target.value)} />
        </label>
        <label className="field sort-filter">Urutkan
          <select value={params.get('sort') || 'priority'} onChange={(event) => change('sort', event.target.value)}>
            <option value="priority">Prioritas</option><option value="newest">Terbaru</option><option value="oldest">Terlama</option><option value="highest">Total terbesar</option>
          </select>
        </label>
      </div>
      {error && <div className="notice notice-error error-with-action" role="alert"><span>{error}</span><button className="button button-outline button-small" onClick={retry}>Coba lagi</button></div>}
      {loading && <div className="table-skeleton" role="status" aria-label="Memuat pesanan"><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></div>}
      {data?.orders.length === 0 && (
        <div className="empty-panel"><ClipboardList size={27} strokeWidth={1.55} /><h3>Pesanan tidak ditemukan</h3><p>Sesuaikan pencarian, tanggal, atau status.</p></div>
      )}
      {data?.orders.length > 0 && (
        <>
          <table className="admin-table orders-table">
            <thead><tr><th scope="col">Kode pesanan</th><th scope="col">Pelanggan</th><th scope="col">Waktu WIB</th><th scope="col">Total</th><th scope="col">Status</th><th scope="col"><span className="visually-hidden">Aksi</span></th></tr></thead>
            <tbody>
              {data.orders.map((order) => (
                <tr key={order.id} className={order.status === 'pending' ? 'requires-review' : undefined}>
                  <td className="order-table-code">{orderCode(order.id)}</td>
                  <td className="order-table-customer"><strong>{order.customerName}</strong></td>
                  <td className="order-table-date">{formatDate(order.createdAt)}</td>
                  <td className="order-table-total"><strong>{formatMoney(order.total)}</strong></td>
                  <td className="order-table-status"><Status value={order.status} /></td>
                  <td className="order-table-action"><Link to={`/admin/orders/${order.id}`} state={{ returnTo: location.pathname + location.search }}
                    className="text-link" aria-label={`Lihat pesanan ${orderCode(order.id)}`}>Lihat <ArrowRight size={16} /></Link></td>
                </tr>
              ))}
            </tbody>
          </table>
          <nav className="admin-pagination" aria-label="Halaman daftar pesanan">
            <span>{data.total} pesanan · Halaman {data.page} dari {data.pages}</span>
            <div>
              <button type="button" className="button button-outline button-small" disabled={data.page <= 1} onClick={() => change('page', data.page - 1)}><ArrowLeft size={15} /> Sebelumnya</button>
              <button type="button" className="button button-outline button-small" disabled={data.page >= data.pages} onClick={() => change('page', data.page + 1)}>Berikutnya <ArrowRight size={15} /></button>
            </div>
          </nav>
        </>
      )}
    </section>
  )
}
