import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownRight, ArrowRight, ArrowUpRight, ChartNoAxesColumnIncreasing, ClipboardCheck, Clock3, Coffee, RefreshCw, ShoppingBag } from 'lucide-react'
import { useAdminData } from '../components/AdminLayout.jsx'
import ProductImage from '../components/ProductImage.jsx'
import Status from '../components/Status.jsx'
import { formatDate, formatMoney, orderCode } from '../data/format.js'
import { jakartaDay, periodRange, periods, rangeLabel } from '../data/period.js'
import './dashboard.css'

const number = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })
const numeric = (value) => number.format(value)
const kpis = [
  ['orders', 'Total pesanan'], ['revenue', 'Pendapatan terverifikasi', formatMoney],
  ['completed', 'Pesanan selesai'], ['cancelled', 'Pesanan dibatalkan'],
  ['average', 'Rata-rata transaksi', formatMoney], ['units', 'Produk terjual'],
]
const groups = [['hour', 'Per jam'], ['day', 'Harian'], ['month', 'Bulanan'], ['year', 'Tahunan']]
const operations = [
  ['pending', 'Menunggu verifikasi', ClipboardCheck],
  ['preparing', 'Sedang diracik', Coffee],
  ['ready', 'Siap diambil', ShoppingBag],
]

function CountUp({ value, format = numeric }) {
  const [amount, setAmount] = useState(value)
  const previous = useRef(value)
  useEffect(() => {
    const from = previous.current === value ? 0 : previous.current
    previous.current = value
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setAmount(value)
      return undefined
    }
    let start
    let frame
    function step(time) {
      start ??= time
      const fraction = Math.min(1, (time - start) / 430)
      setAmount(Math.round(from + (value - from) * (1 - (1 - fraction) ** 3)))
      if (fraction < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <><span aria-hidden="true">{format(amount)}</span><span className="visually-hidden">{format(value)}</span></>
}

function Change({ change }) {
  if (change === null) return <small className="metric-change">Belum ada pembanding</small>
  if (change === 0) return <small className="metric-change">0% dibanding periode sebelumnya</small>
  const Icon = change > 0 ? ArrowUpRight : ArrowDownRight
  return <small className="metric-change"><Icon size={15} aria-hidden="true" />{change > 0 ? '+' : '−'}{numeric(Math.abs(change))}% vs periode sebelumnya</small>
}

function PeriodFilter({ period, setPeriod, from, setFrom, to, setTo }) {
  const today = jakartaDay()
  return (
    <div className="period-control">
      <label className="field">Periode laporan
        <select value={period} onChange={(event) => setPeriod(event.target.value)}>
          {periods.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
      </label>
      {period === 'custom' && <div className="period-custom">
        <label className="field">Tanggal mulai<input type="date" value={from} max={to || today} onChange={(event) => setFrom(event.target.value)} /></label>
        <label className="field">Tanggal akhir<input type="date" value={to} min={from || undefined} max={today} onChange={(event) => setTo(event.target.value)} /></label>
      </div>}
    </div>
  )
}

function BarChart({ points, format = numeric, label, tone }) {
  const [hover, setHover] = useState(null)
  const [focus, setFocus] = useState(() => Math.max(0, points.findIndex(({ value }) => value > 0)))
  const buttons = useRef([])
  const max = Math.max(1, ...points.map(({ value }) => value))
  const selected = hover ?? focus
  const step = Math.max(1, Math.ceil(points.length / 6))

  function move(event, index) {
    const targets = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: points.length - 1 }
    if (!(event.key in targets)) return
    event.preventDefault()
    const next = Math.max(0, Math.min(points.length - 1, targets[event.key]))
    setFocus(next)
    buttons.current[next]?.focus()
  }

  return (
    <div className={`chart chart-${tone || 'orders'}`}>
      <div className="chart-readout" aria-hidden="true"><span>{points[selected]?.label}</span><strong>{format(points[selected]?.value ?? 0)}</strong></div>
      <div className="chart-scroller">
        <div className="chart-plot" style={{ '--bins': points.length }} role="group" aria-label={label}
          onMouseLeave={() => setHover(null)}>
          {points.map(({ label: bin, tick, value }, index) => (
            <div className="chart-slot" key={bin}>
              <button type="button" aria-label={`${bin}, ${format(value)}`} tabIndex={focus === index ? 0 : -1} className={selected === index ? 'chart-hit selected' : 'chart-hit'}
                ref={(node) => { buttons.current[index] = node }} onMouseEnter={() => setHover(index)}
                onFocus={() => { setFocus(index); setHover(null) }}
                onClick={() => { setFocus(index); setHover(null) }} onKeyDown={(event) => move(event, index)}>
                <i aria-hidden="true" style={{ '--height': (value > 0 ? Math.max(1.4, value / max * 100) : 0) + '%' }} />
              </button>
              {(index === 0 || (index % step === 0 && index <= points.length - step) || index === points.length - 1)
                && <span className="chart-tick" aria-hidden="true">{tick || bin}</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function OpsCards({ metrics }) {
  const { data, error, loading, retry } = metrics
  return (
    <section className="dash-section" aria-labelledby="ops-title">
      <div className="dash-section-head"><h2 id="ops-title">Operasional saat ini</h2><span className="live-label"><i /> Langsung</span></div>
      {error && <p className="notice notice-error" role="alert">{error} <button className="text-link" onClick={retry}>Coba lagi</button></p>}
      {loading && <div className="dash-op-grid" role="status" aria-label="Memuat operasional">{operations.map(([key]) => <div className="skeleton" key={key} />)}</div>}
      {data && (
        <div className="dash-op-grid">
          {operations.map(([key, label, Icon]) => (
            <Link className={`op-card op-${key}`} to={`/admin/orders?status=${key}`} key={key}>
              <div className="op-icon"><Icon size={21} strokeWidth={1.75} aria-hidden="true" /></div>
              <div><span>{label}</span><strong><CountUp value={data.counts[key]} /></strong></div>
              <ArrowUpRight size={18} className="op-arrow" aria-hidden="true" />
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}

function CompactOrders({ orders, attention }) {
  return (
    <section className="admin-surface dash-order-panel">
      <div className="dash-section-head"><h2>{attention ? 'Perlu tindakan' : 'Pesanan terbaru'}</h2>
        <Link to={attention ? '/admin/orders?status=pending' : '/admin/orders'} className="text-link">
          {attention ? 'Lihat antrean' : 'Lihat Semua Pesanan'} <ArrowRight size={16} />
        </Link>
      </div>
      {orders.length === 0 ? <p className="dash-empty">{attention ? 'Antrean verifikasi kosong.' : 'Belum ada pesanan.'}</p> : (
        <ul className="dash-order-list">
          {orders.map((order) => (
            <li key={order.id}>
              <Link to={`/admin/orders/${order.id}`} className="dash-order-row">
                <div><strong>{orderCode(order.id)}</strong><span>{order.customerName} · {formatDate(order.createdAt)} WIB</span></div>
                <Status value={order.status} />
                <strong>{formatMoney(order.total)}</strong>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function ProductsPanel({ data }) {
  const largest = Math.max(1, ...data.categories.map(({ value }) => value))
  return (
    <div className="dashboard-split">
      <section className="admin-surface dash-products-panel">
        <div className="dash-section-head"><h2>Produk terlaris</h2></div>
        {data.bestSellers.length === 0 ? <p className="dash-empty">Belum ada penjualan terverifikasi pada periode ini.</p> : (
          <ol className="best-products">
            {data.bestSellers.map((product) => (
              <li key={product.id}><ProductImage product={product} alt="" width="48" height="48" />
                <div><strong>{product.name}</strong><span>{numeric(product.units)} terjual</span></div><strong>{formatMoney(product.revenue)}</strong>
              </li>
            ))}
          </ol>
        )}
      </section>
      <section className="admin-surface dash-products-panel">
        <div className="dash-section-head"><h2>Penjualan per kategori</h2></div>
        {data.categories.length === 0 ? <p className="dash-empty">Kategori akan muncul setelah ada penjualan.</p> : (
          <ul className="category-chart">
            {data.categories.map(({ label, value }) => (
              <li key={label}><div><span>{label}</span><strong>{numeric(value)} item</strong></div>
                <div className="category-track" aria-hidden="true"><i style={{ width: `${value / largest * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

export default function AdminDashboard() {
  const [period, setPeriod] = useState('today')
  const [from, setFrom] = useState(jakartaDay())
  const [to, setTo] = useState(jakartaDay())
  const [group, setGroup] = useState('')
  const range = periodRange(period, from, to)
  const history = useAdminData('analytics', { period, ...(period === 'custom' && { from, to }), ...(group && { group }) }, Boolean(range))
  const operationsData = useAdminData('operations')
  const { data, loading, error, retry } = history

  return (
    <div className="analytics-view">
      <OpsCards metrics={operationsData} />
      <section className="dash-section" aria-labelledby="sales-title">
        <div className="sales-heading">
          <div><h2 id="sales-title">Ringkasan penjualan</h2>
            {range && <p>{rangeLabel(range.from, range.to)} WIB · Pembanding {rangeLabel(range.previous, range.from)}</p>}
          </div>
          <PeriodFilter period={period} setPeriod={setPeriod} from={from} setFrom={setFrom} to={to} setTo={setTo} />
        </div>
        {!range && <p className="notice notice-error" role="alert">Pilih tanggal mulai dan akhir yang valid, hingga lima tahun.</p>}
        {error && <div className="notice notice-error error-with-action" role="alert"><span>{error}</span><button className="button button-outline button-small" onClick={retry}><RefreshCw size={15} /> Coba lagi</button></div>}
        {loading && <div className="kpi-grid" role="status" aria-label="Memuat statistik">{kpis.map(([key]) => <div className="kpi-card skeleton" key={key} />)}</div>}
        {data && (
          <dl className="kpi-grid">
            {kpis.map(([key, title, format]) => (
              <div className="kpi-card" key={key}><dt>{title}</dt><dd><CountUp value={data.current[key]} format={format} /></dd><dd className="kpi-trend"><Change change={data.changes[key]} /></dd></div>
            ))}
          </dl>
        )}
      </section>
      {data && (
        <>
          <div className="dashboard-split" key={`${data.range.from}-${data.range.to}-${data.grouping}`}>
            <section className="admin-surface chart-panel">
              <div className="dash-section-head"><div><h2>Tren pesanan</h2><p>{data.sharedHours ? 'Akumulasi per jam sepanjang periode' : 'Berdasarkan waktu pemesanan, WIB'}</p></div>
                <label className="field chart-group"><span className="visually-hidden">Pengelompokan grafik</span>
                  <select value={group || data.grouping} onChange={(event) => setGroup(event.target.value)}>
                    {groups.map(([id, name]) => <option value={id} key={id}>{name}</option>)}
                  </select>
                </label>
              </div>
              <BarChart points={data.points.map(({ label, tick, orders }) => ({ label, tick, value: orders }))} label="Jumlah pesanan" />
            </section>
            <section className="admin-surface chart-panel">
              <div className="dash-section-head"><div><h2>Pendapatan terverifikasi</h2><p>Berdasarkan waktu pemesanan, WIB</p></div><ChartNoAxesColumnIncreasing size={19} aria-hidden="true" /></div>
              <BarChart points={data.points.map(({ label, tick, revenue }) => ({ label, tick, value: revenue }))} format={formatMoney} label="Pendapatan terverifikasi" tone="revenue" />
            </section>
          </div>
          <ProductsPanel data={data} />
          <section className="admin-surface chart-panel peak-panel" key={data.range.from + ':' + data.range.to}>
            <div className="dash-section-head"><div><h2>Jam ramai</h2><p>Distribusi pesanan sepanjang hari, WIB</p></div><Clock3 size={20} aria-hidden="true" /></div>
            <BarChart points={data.peak} label="Jumlah pesanan per jam" tone="peak" />
          </section>
        </>
      )}
      {operationsData.data && (
        <div className="dashboard-split"><CompactOrders orders={operationsData.data.attention} attention /><CompactOrders orders={operationsData.data.recent} /></div>
      )}
    </div>
  )
}
