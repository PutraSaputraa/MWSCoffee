import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowRight, ArrowUpRight, MapPin, Plus, Search, ShoppingBag } from 'lucide-react'
import ProductImage from '../components/ProductImage.jsx'
import Quantity from '../components/Quantity.jsx'
import Status from '../components/Status.jsx'
import { useOrdering } from '../components/OrderingLayout.jsx'
import { categories, categoryLabel } from '../data/catalog.js'
import { formatMoney, orderCode } from '../data/format.js'
import { setShopPreference } from '../data/localShop.js'

const categoryOptions = [{ id: 'all', label: 'Semua' }, ...categories]
const orderSteps = [
  ['Pilih menu', 'Tambahkan favoritmu ke keranjang, lalu isi nama dan nomor HP.'],
  ['Bayar via transfer', 'Bayar sesuai total pesanan dan unggah bukti untuk diverifikasi.'],
  ['Ambil di kafe', 'Saat siap, tunjukkan nota atau sebutkan nomor HP pemesan.'],
]

function Hero() {
  return (
    <section className="hero shell" aria-labelledby="hero-title">
      <div className="hero-copy">
        <p className="hero-kicker">Kedai kopi & pastry</p>
        <h1 id="hero-title">
          <span className="hero-line"><span>Kopi untuk</span></span>
          <span className="hero-line"><span>setiap <span className="hero-accent">jeda.</span></span></span>
        </h1>
        <p className="hero-intro">Dari kopi gula aren hingga pastry untuk teman ngopi. Pesan favoritmu dan ambil di MWS Coffee.</p>
        <div className="hero-actions">
          <Link className="button button-primary" to="/menu">Jelajahi Menu <ArrowUpRight size={19} strokeWidth={1.7} /></Link>
          <a className="text-link" href="#cara-pesan">Cara pesan <ArrowDown size={16} strokeWidth={1.8} /></a>
        </div>
      </div>
      <figure className="hero-picture">
        <img src="/images/coffee-hero.webp" alt="Segelas kopi susu di meja kayu yang terkena cahaya matahari" fetchPriority="high" width="1308" height="2325" />
      </figure>
    </section>
  )
}

function ProductCard({ product, index }) {
  const { cart, addProduct, changeQuantity } = useOrdering()
  const quantity = cart[product.id] ?? 0
  return (
    <article className={product.active ? 'product-card' : 'product-card is-unavailable'} style={{ '--item-delay': `${Math.min(index, 6) * 25}ms` }}>
      <div className={`product-image product-image-${product.image.includes(':') ? 'custom' : product.image}`}>
        <ProductImage product={product} width="670" height="700" />
      </div>
      <div className="product-detail">
        <span className="product-category">{categoryLabel(product.category)}</span>
        <h3>{product.name}</h3>
        <p>{product.description}</p>
      </div>
      <div className="product-actions">
        <strong>{formatMoney(product.price)}</strong>
        {!product.active ? <span className="unavailable-text">Tidak tersedia</span> : quantity > 0 ? (
          <Quantity name={product.name} value={quantity} onChange={(delta) => delta > 0 ? addProduct(product) : changeQuantity(product.id, delta)} />
        ) : (
          <button type="button" className="product-add" aria-label={`Tambah ${product.name}`} onClick={() => addProduct(product)}>
            <span>Tambah</span><Plus size={18} strokeWidth={1.7} />
          </button>
        )}
      </div>
    </article>
  )
}

function ProductGrid({ products, filterKey }) {
  const { catalogError, retryCatalog } = useOrdering()
  if (catalogError) return <div className="empty-panel menu-empty" role="alert"><h3>Menu belum bisa dimuat</h3><button className="button button-outline" onClick={retryCatalog}>Coba lagi</button></div>
  if (!products) return (
    <div className="product-grid" aria-label="Memuat menu" role="status">
      {[0, 1, 2, 3].map((index) => <div key={index} className="product-skeleton"><div className="skeleton" /><div className="skeleton" /></div>)}
    </div>
  )
  if (!products.length) return null
  return (
    <div className="product-grid" key={filterKey}>
      {products.map((product, index) => <ProductCard key={product.id} product={product} index={index} />)}
    </div>
  )
}

function AboutStory({ full = false }) {
  return (
    <section className={full ? 'about-section full-story' : 'about-section'} aria-labelledby="about-title">
      <div className="shell about-grid">
        <figure className="about-picture">
          <img src="/images/cafe-interior.webp" alt="Interior kedai kopi dengan tanaman dan cahaya dari jendela" loading="lazy" width="1000" height="667" />
          <figcaption>Foto ilustrasi suasana kafe</figcaption>
        </figure>
        <div className="about-copy">
          <p className="about-kicker">Tentang MWS Coffee</p>
          {full
            ? <h1 id="about-title" className="section-title">Ruang untuk menikmati jeda.</h1>
            : <h2 id="about-title" className="section-title">Ruang untuk menikmati jeda.</h2>}
          <p>Ada kopi untuk menemani obrolan, matcha untuk hari yang lebih tenang, dan pastry untuk dibagi.</p>
          {full ? <p className="store-pickup"><MapPin aria-hidden="true" size={18} /> Ambil pesanan langsung di MWS Coffee saat statusnya siap.</p>
            : <Link className="text-link" to="/about">Kenali MWS Coffee <ArrowUpRight size={18} /></Link>}
        </div>
      </div>
    </section>
  )
}

function HowTo() {
  return (
    <section id="cara-pesan" className="shell how-section" aria-labelledby="how-title">
      <div className="how-heading">
        <h2 id="how-title">Cara pesan</h2>
        <Link className="text-link" to="/menu">Mulai dari menu <ArrowUpRight size={17} /></Link>
      </div>
      <ol className="order-journey">
        {orderSteps.map(([title, description], index) => (
          <li key={title}>
            <span className="journey-step" aria-hidden="true">{index + 1}</span>
            <div><h3>{title}</h3><p>{description}</p></div>
          </li>
        ))}
      </ol>
    </section>
  )
}

export default function Home() {
  const { products, activeOrders, ordersError, catalogError } = useOrdering()
  const order = ordersError ? null : activeOrders[0]
  const featured = products?.filter(({ active }) => active).slice(0, 4)
  useEffect(() => { document.title = 'MWS Coffee | Kopi untuk setiap jeda' }, [])
  return (
    <>
      <Hero />
      {order && (
        <section className="shell home-order" aria-labelledby="home-order-title">
          <div><h2 id="home-order-title">Pesanan aktif</h2><strong>{orderCode(order.id)}</strong></div>
          <Status value={order.status} />
          <strong>{formatMoney(order.total)}</strong>
          <Link className="button button-outline" to={`/orders/${order.id}`}>Lihat Pesanan <ArrowRight size={17} /></Link>
        </section>
      )}
      {(catalogError || !featured || featured.length > 0) && (
        <section className="shell featured-section" aria-labelledby="featured-title">
          <div className="customer-section-heading">
            <h2 id="featured-title" className="section-title">Pilihan MWS</h2>
            <Link className="text-link" to="/menu">Lihat Semua Menu <ArrowRight size={17} /></Link>
          </div>
          <ProductGrid products={featured} />
        </section>
      )}
      <AboutStory />
      <HowTo />
    </>
  )
}

export function MenuPage() {
  const { products, count, total, preferences, catalogError } = useOrdering()
  const [search, setSearch] = useState('')
  const category = preferences.category ?? 'all'
  const needle = search.trim().toLocaleLowerCase('id-ID')
  const visible = useMemo(() => products?.filter((product) => (
    (category === 'all' || product.category === category)
    && (!needle || `${product.name} ${product.description}`.toLocaleLowerCase('id-ID').includes(needle))
  )).sort((first, second) => Number(second.active) - Number(first.active)), [category, needle, products])
  useEffect(() => { document.title = 'Menu | MWS Coffee' }, [])
  return (
    <div className={`shell catalogue-page${count ? ' has-menu-cart' : ''}`}>
      <header className="customer-page-heading">
        <h1>Menu kami</h1>
        <p>Kopi, minuman non-kopi, dan pastry untuk menemani jedamu.</p>
      </header>
      <div className="catalogue-controls">
        <div className="category-tabs" aria-label="Kategori menu" role="group">
          {categoryOptions.map(({ id, label }) => (
            <button type="button" key={id} aria-pressed={category === id} onClick={() => setShopPreference('category', id)}>{label}</button>
          ))}
        </div>
        <label className="catalogue-search">
          <Search size={19} aria-hidden="true" /><span className="visually-hidden">Cari menu</span>
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari menu" />
        </label>
      </div>
      <ProductGrid products={visible} filterKey={category} />
      {visible?.length === 0 && !catalogError && (
        <div className="empty-panel menu-empty">
          <Search size={26} aria-hidden="true" />
          <h2>{needle ? 'Menu tidak ditemukan' : 'Menu belum tersedia'}</h2>
          <p>{needle ? 'Coba kata kunci atau kategori lain.' : 'Pilih kategori lain atau cek kembali nanti.'}</p>
          {(needle || category !== 'all') && <button type="button" className="button button-outline" onClick={() => { setSearch(''); setShopPreference('category', 'all') }}>Lihat semua menu</button>}
        </div>
      )}
      {count > 0 && (
        <Link to="/cart" className="menu-cart-summary">
          <ShoppingBag size={22} strokeWidth={1.7} aria-hidden="true" />
          <div><strong>Lihat Keranjang</strong><span>{count} item</span></div>
          <strong>{formatMoney(total)}</strong><ArrowRight size={18} aria-hidden="true" />
        </Link>
      )}
    </div>
  )
}

export function AboutPage() {
  useEffect(() => { document.title = 'Tentang Kami | MWS Coffee' }, [])
  return <><AboutStory full /><HowTo /></>
}
