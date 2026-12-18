import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowDown, ArrowRight, ArrowUpRight, Coffee, Layers3, Landmark, Menu, Plus,
  ReceiptText, ShoppingBag, Store, X,
} from 'lucide-react'
import Brand from '../components/Brand.jsx'
import Checkout from '../components/Checkout.jsx'
import { categories, categoryLabel, productPhoto } from '../data/catalog.js'
import { formatMoney, MAX_LINES, MAX_QUANTITY, readLocal, writeLocal } from '../data/format.js'
import { watchProducts, watchTransfer } from '../data/store.js'
import { downloadReceipt } from '../data/receipt.js'

const cartKey = 'mwscoffee-cart'
const lastOrderKey = 'mwscoffee-last-order'
const navItems = [
  { href: '#beranda', label: 'Beranda' },
  { href: '#menu', label: 'Menu' },
  { href: '#tentang', label: 'Tentang kami' },
  { href: '#cara-pesan', label: 'Cara pesan' },
]

const services = [
  { icon: Coffee, title: 'Diracik saat dipesan', detail: 'Kopi dan teman ngopi' },
  { icon: Landmark, title: 'Transfer bank', detail: 'Bukti dicek oleh tim kafe' },
  { icon: Store, title: 'Ambil di kafe', detail: 'Tunjukkan nota atau nomor HP' },
]

const steps = [
  { icon: ShoppingBag, title: 'Pilih menu', description: 'Masukkan menu favorit ke keranjang, lalu isi nama dan nomor HP.' },
  { icon: Landmark, title: 'Transfer pembayaran', description: 'Transfer sesuai total dan unggah bukti. Tim kafe akan mengeceknya.' },
  { icon: ReceiptText, title: 'Ambil pesanan', description: 'Setelah status siap diambil, tunjukkan nota atau sebutkan nomor HP ke tim kami.' },
]

function Navigation({ cartCount, onCart }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <header className="site-header">
      <div className="shell header-inner">
        <Brand />
        <nav id="site-navigation" aria-label="Navigasi utama" className={expanded ? 'site-nav is-open' : 'site-nav'}>
          {navItems.map(({ href, label }) => (
            <a key={href} href={href} onClick={() => setExpanded(false)}>{label}</a>
          ))}
        </nav>
        <div className="header-actions">
          <button type="button" className="cart-trigger" onClick={onCart} aria-label={`Keranjang, ${cartCount} item`}>
            <ShoppingBag size={19} strokeWidth={1.8} />
            <span className="cart-trigger-label">Keranjang</span>
            <span className="cart-count" aria-hidden="true">{cartCount}</span>
          </button>
          <button type="button" className="icon-button mobile-menu" aria-expanded={expanded} aria-controls="site-navigation" aria-label={expanded ? 'Tutup navigasi' : 'Buka navigasi'} onClick={() => setExpanded(!expanded)}>
            {expanded ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
    </header>
  )
}

function Hero() {
  return (
    <>
      <section id="beranda" className="hero" aria-labelledby="hero-title">
        <div className="hero-picture">
          <img src="/images/coffee-hero.webp" alt="Segelas kopi susu di bawah cahaya hangat" fetchPriority="high" width="1200" height="1400" />
        </div>
        <div className="shell hero-inner">
          <div className="hero-copy">
            <p className="overline hero-overline"><span /> KEDAI KOPI & PASTRY</p>
            <h1 id="hero-title">Kopi untuk<br />setiap <em>jeda.</em></h1>
            <p className="hero-intro">Secangkir kopi, teman ngemil, dan waktu untuk bernapas. Pilih favoritmu, pesan online, lalu ambil di MWS Coffee.</p>
            <div className="hero-actions">
              <a className="button button-gold" href="#menu">Jelajahi menu <ArrowUpRight size={19} strokeWidth={1.8} /></a>
              <a className="hero-link" href="#cara-pesan">Cara pesan <ArrowDown size={16} /></a>
            </div>
          </div>
        </div>
      </section>
      <div className="service-band">
        <div className="shell service-grid">
          {services.map(({ icon: Icon, title, detail }) => (
            <div className="service" key={title}>
              <Icon size={24} strokeWidth={1.55} aria-hidden="true" />
              <div><strong>{title}</strong><span>{detail}</span></div>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

function ProductCard({ product, quantity, onAdd }) {
  return (
    <article className="product-card">
      <div className={`product-image product-image-${product.image.split('/').length === 1 ? product.image : 'custom'}`}>
        <img src={productPhoto(product)} alt={product.name} width="650" height="500" loading="lazy" onError={(event) => {
          if (!event.currentTarget.src.endsWith('/coffee-hero.webp')) event.currentTarget.src = '/images/coffee-hero.webp'
        }} />
      </div>
      <div className="product-body">
        <span className="product-category">{categoryLabel(product.category)}</span>
        <h3>{product.name}</h3>
        <p>{product.description}</p>
        <div className="product-bottom">
          <strong>{formatMoney(product.price)}</strong>
          <button type="button" className="product-add" aria-label={`Tambah ${product.name}`} disabled={quantity >= MAX_QUANTITY} onClick={() => onAdd(product)}>
            <Plus size={20} strokeWidth={1.8} />
          </button>
        </div>
      </div>
    </article>
  )
}

function MenuSection({ products, onAdd, cart, catalogError }) {
  const [category, setCategory] = useState('all')
  const available = products?.filter((product) => product.active && (category === 'all' || product.category === category))

  return (
    <section id="menu" className="shell menu-section" aria-labelledby="menu-title">
      <div className="section-top">
        <div>
          <p className="overline section-overline"><span /> MENU MWS COFFEE</p>
          <h2 className="section-title" id="menu-title">Mau pesan apa?</h2>
          <p className="section-intro">Dari kopi gula aren sampai pastry untuk teman ngopi.</p>
        </div>
        <div className="filters" role="group" aria-label="Kategori menu">
          {[{ id: 'all', label: 'Semua' }, ...categories].map(({ id, label }) => (
            <button type="button" key={id} aria-pressed={category === id} onClick={() => setCategory(id)}>{label}</button>
          ))}
        </div>
      </div>

      {catalogError && <div className="notice notice-error" role="alert">Menu belum bisa dimuat. Periksa koneksi dan muat ulang halaman.</div>}
      {!catalogError && !available && (
        <div className="product-grid" aria-label="Memuat menu" role="status">
          {Array.from({ length: 4 }, (_, index) => <div className="skeleton" key={index} />)}
        </div>
      )}
      {!catalogError && available?.length === 0 && (
        <div className="empty-panel menu-empty">
          <span className="empty-icon"><Layers3 size={25} /></span>
          <h3>{category === 'all' ? 'Menu belum tersedia' : 'Kategori ini sedang kosong'}</h3>
          {category !== 'all' && <button className="text-link" type="button" onClick={() => setCategory('all')}>Lihat semua menu <ArrowRight size={16} /></button>}
        </div>
      )}
      {available?.length > 0 && (
        <div className="product-grid">
          {available.map((product) => <ProductCard key={product.id} product={product} onAdd={onAdd} quantity={cart[product.id] ?? 0} />)}
        </div>
      )}
    </section>
  )
}

function About() {
  return (
    <section id="tentang" className="about-section" aria-labelledby="about-title">
      <div className="shell about-grid">
        <figure className="about-picture">
          <img src="/images/cafe-interior.webp" alt="Ilustrasi suasana kafe dengan bangku kayu dan tanaman" width="1100" height="950" loading="lazy" />
        </figure>
        <div className="about-copy">
          <p className="overline section-overline"><span /> TENTANG MWS COFFEE</p>
          <h2 className="section-title" id="about-title">Tempat untuk<br />menikmati <em>jeda.</em></h2>
          <p>Di MWS Coffee, selalu ada alasan untuk mampir. Nikmati kopi, minuman non-kopi, dan pastry untuk menemani obrolan, kerja, atau waktu sendiri.</p>
          <p>Kalau waktumu singkat, pesan dulu dari sini dan ambil di kafe saat sudah siap.</p>
          <a className="text-link" href="#menu">Lihat menu kami <ArrowUpRight size={17} /></a>
        </div>
      </div>
    </section>
  )
}

function HowTo() {
  return (
    <section id="cara-pesan" className="shell how-section" aria-labelledby="how-title">
      <p className="overline section-overline"><span /> CARA PESAN</p>
      <h2 className="section-title" id="how-title">Pesan dulu, ambil di kafe.</h2>
      <ol className="steps-grid">
        {steps.map(({ icon: Icon, title, description }) => (
          <li key={title}>
            <span className="step-icon"><Icon size={24} strokeWidth={1.65} aria-hidden="true" /></span>
            <div><h3>{title}</h3><p>{description}</p></div>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Footer({ lastOrder }) {
  return (
    <footer className="site-footer">
      <div className="shell footer-inner">
        <Brand light />
        <nav aria-label="Navigasi footer">
          <a href="#menu">Menu</a>
          <a href="#tentang">Tentang kami</a>
          <a href="#cara-pesan">Cara pesan</a>
          {lastOrder && <Link to={`/nota/${lastOrder}`}>Nota terakhir</Link>}
        </nav>
        <Link className="footer-admin" to="/admin">Masuk admin <ArrowUpRight size={15} /></Link>
      </div>
      <div className="shell footer-bottom">
        <span>© {new Date().getFullYear()} MWS Coffee</span>
        <a className="back-top" href="#beranda">Kembali ke atas <ArrowUpRight size={14} /></a>
      </div>
    </footer>
  )
}

export default function Shop() {
  const navigate = useNavigate()
  const [products, setProducts] = useState(null)
  const [catalogError, setCatalogError] = useState(false)
  const [transfer, setTransfer] = useState({ value: undefined, error: false })
  const [cart, setCart] = useState(() => {
    const previous = readLocal(cartKey, {})
    return Object.fromEntries(Object.entries(previous)
      .filter(([, quantity]) => Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_QUANTITY))
  })
  const [cartOpen, setCartOpen] = useState(false)
  const [message, setMessage] = useState(null)
  const [lastOrder] = useState(() => readLocal(lastOrderKey, null))

  useEffect(() => {
    document.title = 'MWS Coffee | Kopi untuk setiap jeda'
    const stopProducts = watchProducts((nextProducts) => {
      setProducts(nextProducts)
      const active = new Set(nextProducts.filter((product) => product.active).map(({ id }) => id))
      setCart((current) => Object.keys(current).every((id) => active.has(id))
        ? current
        : Object.fromEntries(Object.entries(current).filter(([id]) => active.has(id))))
    }, () => setCatalogError(true))
    const stopTransfer = watchTransfer(
      (value) => setTransfer({ value, error: false }),
      () => setTransfer({ value: null, error: true }),
    )
    return () => { stopProducts(); stopTransfer() }
  }, [])

  useEffect(() => { writeLocal(cartKey, cart) }, [cart])
  useEffect(() => {
    if (!message) return undefined
    const timeout = window.setTimeout(() => setMessage(null), 2700)
    return () => window.clearTimeout(timeout)
  }, [message])

  const items = (products ?? [])
    .filter((product) => product.active && cart[product.id] > 0)
    .map((product) => ({ ...product, quantity: cart[product.id], unitPrice: product.price }))
  const count = items.reduce((sum, item) => sum + item.quantity, 0)

  function changeQuantity(id, delta) {
    setCart((previous) => {
      const next = { ...previous }
      const quantity = Math.min(MAX_QUANTITY, (next[id] ?? 0) + delta)
      if (quantity > 0) next[id] = quantity
      else delete next[id]
      return next
    })
  }

  function addProduct(product) {
    if (!cart[product.id] && items.length >= MAX_LINES) {
      setMessage({ text: `Maksimal ${MAX_LINES} jenis menu dalam satu pesanan.` })
      return
    }
    changeQuantity(product.id, 1)
    setMessage({ text: `${product.name} ditambahkan.` })
  }

  function complete(order) {
    writeLocal(lastOrderKey, order.id)
    setCart({})
    writeLocal(cartKey, {})
    setCartOpen(false)
    navigate(`/nota/${order.id}`)
    void downloadReceipt(order).catch(() => {
      // The receipt page also offers a manual download.
    })
  }

  return (
    <>
      <a className="skip-link" href="#menu">Langsung ke menu</a>
      <Navigation cartCount={count} onCart={() => setCartOpen(true)} />
      <main>
        <Hero />
        <MenuSection products={products} onAdd={addProduct} cart={cart} catalogError={catalogError} />
        <About />
        <HowTo />
      </main>
      <Footer lastOrder={lastOrder} />
      <div className="toast-space" role="status" aria-live="polite">{message && <div className="toast">{message.text}</div>}</div>
      {cartOpen && (
        <Checkout items={items} onQuantity={changeQuantity} onClose={() => setCartOpen(false)} onComplete={complete} paymentConfig={transfer} catalogError={catalogError} />
      )}
    </>
  )
}
