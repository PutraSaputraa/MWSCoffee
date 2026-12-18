import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowRight, ArrowUpRight, Check, Menu, Plus, ShoppingBag } from 'lucide-react'
import Brand from '../components/Brand.jsx'
import CartDrawer from '../components/CartDrawer.jsx'
import Dialog from '../components/Dialog.jsx'
import { useOrdering } from '../components/OrderingLayout.jsx'
import ProductImage from '../components/ProductImage.jsx'
import Quantity from '../components/Quantity.jsx'
import { categories, categoryLabel } from '../data/catalog.js'
import { formatMoney, MAX_LINES } from '../data/format.js'

const navigation = [
  { id: 'beranda', label: 'Beranda' },
  { id: 'menu', label: 'Menu' },
  { id: 'tentang', label: 'Tentang kami' },
  { id: 'cara-pesan', label: 'Cara pesan' },
]

const allCategories = [{ id: 'all', label: 'Semua' }, ...categories]

const orderSteps = [
  { title: 'Pilih menu', description: 'Masukkan pilihanmu ke keranjang, lalu isi nama dan nomor HP.' },
  { title: 'Bayar via transfer', description: 'Transfer sesuai total pesanan dan unggah fotonya untuk diverifikasi.' },
  { title: 'Ambil di kafe', description: 'Saat pesanan siap, tunjukkan nota atau sebutkan nomor HP pemesan.' },
]

function Navigation({ count, onCart }) {
  const [open, setOpen] = useState(false)
  const [scroll, setScroll] = useState({ active: 'beranda', away: false })

  useEffect(() => {
    let scheduled = 0
    function update() {
      scheduled = 0
      const active = navigation.findLast(({ id }) => {
        const section = document.getElementById(id)
        return section && section.getBoundingClientRect().top <= 125
      })?.id ?? 'beranda'
      const away = window.scrollY > 12
      setScroll((current) => current.active === active && current.away === away ? current : { active, away })
    }
    function onScroll() {
      if (!scheduled) scheduled = window.requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (scheduled) window.cancelAnimationFrame(scheduled)
    }
  }, [])

  const links = navigation.map(({ id, label }) => (
    <a key={id} href={`#${id}`} aria-current={scroll.active === id ? 'location' : undefined} onClick={() => setOpen(false)}>
      {label}
    </a>
  ))

  return (
    <>
      <header className={`site-header store-header${scroll.away ? ' is-scrolled' : ''}`}>
        <div className="shell header-inner">
          <Brand />
          <nav className="site-nav" aria-label="Navigasi utama">{links}</nav>
          <div className="header-actions">
            <button type="button" className="cart-trigger" onClick={onCart} aria-haspopup="dialog">
              <ShoppingBag size={19} strokeWidth={1.7} aria-hidden="true" />
              <span className="cart-trigger-label">Keranjang</span>
              <span className="cart-count" key={count}>{count}<span className="visually-hidden"> item</span></span>
            </button>
            <button className="icon-button nav-trigger" type="button" aria-label="Buka navigasi" aria-haspopup="dialog" onClick={() => setOpen(true)}>
              <Menu size={23} strokeWidth={1.65} />
            </button>
          </div>
        </div>
      </header>
      {open && (
        <Dialog title="Navigasi" drawer onClose={() => setOpen(false)} className="nav-drawer">
          <nav className="dialog-body mobile-nav" aria-label="Navigasi utama">{links}</nav>
        </Dialog>
      )}
    </>
  )
}

function Hero() {
  return (
    <section id="beranda" className="hero shell" aria-labelledby="hero-title">
      <div className="hero-copy">
        <p className="hero-kicker">Kedai kopi & pastry</p>
        <h1 id="hero-title">
          <span className="hero-line"><span>Kopi untuk</span></span>
          <span className="hero-line"><span>setiap <em>jeda.</em></span></span>
        </h1>
        <p className="hero-intro">Dari kopi gula aren hingga pastry untuk teman ngopi. Pesan favoritmu dan ambil di MWS Coffee.</p>
        <div className="hero-actions">
          <a className="button button-primary" href="#menu">Jelajahi menu <ArrowUpRight size={19} strokeWidth={1.7} /></a>
          <a className="text-link" href="#cara-pesan">Cara pesan <ArrowDown size={16} strokeWidth={1.8} /></a>
        </div>
      </div>
      <figure className="hero-picture">
        <img src="/images/coffee-hero.webp" alt="Segelas kopi susu di meja kayu yang terkena cahaya matahari" fetchPriority="high" width="1308" height="2325" />
      </figure>
    </section>
  )
}

function ProductCard({ product, quantity, onAdd, onChange, index }) {
  return (
    <article className={`product-card${product.active ? '' : ' is-unavailable'}`} style={{ '--item-delay': `${Math.min(index, 6) * 28}ms` }}>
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
          <Quantity name={product.name} value={quantity} onChange={(delta) => delta > 0 ? onAdd(product) : onChange(product.id, delta)} />
        ) : (
          <button type="button" className="product-add" aria-label={`Tambah ${product.name}`} onClick={() => onAdd(product)}>
            <span>Tambah</span><Plus size={18} strokeWidth={1.7} />
          </button>
        )}
      </div>
    </article>
  )
}

function MenuSection({ products, cart, catalogError, onAdd, onChange }) {
  const [category, setCategory] = useState('all')
  const visible = products?.filter((product) => category === 'all' || product.category === category)
    .sort((a, b) => Number(b.active) - Number(a.active))

  return (
    <section id="menu" className="shell menu-section" aria-labelledby="menu-title">
      <div className="menu-heading">
        <h2 id="menu-title" className="section-title">Menu kami</h2>
        <div className="category-tabs" aria-label="Kategori menu" role="group">
          {allCategories.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={category === id} onClick={() => setCategory(id)}>{label}</button>
          ))}
        </div>
      </div>
      {catalogError && <p className="notice notice-error" role="alert">Gagal memuat menu. Muat ulang halaman untuk mencoba lagi.</p>}
      {!catalogError && !visible && (
        <div className="product-grid" aria-label="Memuat menu" role="status">
          {[0, 1, 2, 3].map((index) => <div key={index} className="product-skeleton"><div className="skeleton" /><div className="skeleton" /></div>)}
        </div>
      )}
      {visible?.length === 0 && !catalogError && (
        <div className="empty-panel menu-empty">
          <h3>{category === 'all' ? 'Menu belum tersedia' : 'Kategori ini sedang kosong'}</h3>
          {category !== 'all' && <button type="button" className="text-link" onClick={() => setCategory('all')}>Lihat semua menu <ArrowRight size={16} /></button>}
        </div>
      )}
      {visible?.length > 0 && (
        <div className="product-grid" key={category}>
          {visible.map((product, index) => (
            <ProductCard key={product.id} product={product} index={index} quantity={cart[product.id] ?? 0} onAdd={onAdd} onChange={onChange} />
          ))}
        </div>
      )}
    </section>
  )
}

function About() {
  const ref = useRef(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return undefined
    const section = ref.current
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        section.classList.add('is-revealed')
        observer.disconnect()
      }
    }, { threshold: 0.16 })
    observer.observe(section)
    return () => observer.disconnect()
  }, [])

  return (
    <section ref={ref} id="tentang" className="about-section" aria-labelledby="about-title">
      <div className="shell about-grid">
        <figure className="about-picture">
          <img src="/images/cafe-interior.webp" alt="Interior kafe dengan bangku kayu dan cahaya dari jendela" width="1150" height="1666" loading="lazy" />
          <figcaption>Foto ilustrasi suasana kafe</figcaption>
        </figure>
        <div className="about-copy">
          <span className="about-kicker">Tentang MWS Coffee</span>
          <h2 id="about-title" className="section-title">Ruang untuk menikmati jeda.</h2>
          <p>Ada kopi untuk menemani obrolan, matcha untuk hari yang lebih tenang, dan pastry untuk dibagi.</p>
          <a className="text-link" href="#menu">Lihat menu <ArrowUpRight size={18} /></a>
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
        <a className="text-link" href="#menu">Mulai dari menu <ArrowUpRight size={17} /></a>
      </div>
      <ol className="order-journey">
        {orderSteps.map(({ title, description }, index) => (
          <li key={title}>
            <span className="journey-step" aria-hidden="true">{index + 1}</span>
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
          <a href="#cara-pesan">Cara pesan</a>
          {lastOrder && <Link to={`/nota/${lastOrder}`}>Nota terakhir</Link>}
        </nav>
        <Link to="/admin" className="footer-admin">Masuk admin <ArrowUpRight size={15} /></Link>
      </div>
      <div className="shell footer-bottom">
        <span>© {new Date().getFullYear()} MWS Coffee</span>
      </div>
    </footer>
  )
}

export default function Shop() {
  const {
    products, catalogError, transfer, cart, items, count, total, lastOrder, changeQuantity,
  } = useOrdering()
  const navigate = useNavigate()
  const location = useLocation()
  const [cartOpen, setCartOpen] = useState(false)
  const [notice, setNotice] = useState(null)

  useEffect(() => {
    document.title = 'MWS Coffee | Kopi untuk setiap jeda'
    const frame = window.requestAnimationFrame(() => {
      const target = location.hash && document.getElementById(location.hash.slice(1))
      if (target) target.scrollIntoView()
      else window.scrollTo({ top: 0, behavior: 'instant' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [location.hash])

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(null), 2700)
    return () => window.clearTimeout(timer)
  }, [notice])

  function addProduct(product) {
    const added = changeQuantity(product.id, 1)
    setNotice(added
      ? { text: `${product.name} ditambahkan.`, success: true }
      : { text: `Maksimal ${MAX_LINES} jenis menu dalam satu pesanan.`, success: false })
  }

  return (
    <div className={count ? 'storefront has-cart' : 'storefront'}>
      <a className="skip-link" href="#menu">Langsung ke menu</a>
      <Navigation count={count} onCart={() => setCartOpen(true)} />
      <main>
        <Hero />
        <MenuSection products={products} cart={cart} onAdd={addProduct} onChange={changeQuantity} catalogError={catalogError} />
        <About />
        <HowTo />
      </main>
      <Footer lastOrder={lastOrder} />
      <div className="toast-space" role="status" aria-live="polite">
        {notice && <div className="toast">{notice.success && <Check size={17} />}{notice.text}</div>}
      </div>
      {count > 0 && (
        <button type="button" className="mobile-cart-bar" onClick={() => setCartOpen(true)} aria-label={`Lihat keranjang, ${count} item`}>
          <ShoppingBag size={20} /><span>Lihat keranjang <small>{count} item</small></span><strong>{formatMoney(total)}</strong>
        </button>
      )}
      {cartOpen && (
        <CartDrawer items={items} count={count} total={total} paymentConfig={transfer} catalogError={catalogError}
          onQuantity={changeQuantity} onClose={() => setCartOpen(false)} onCheckout={() => {
            setCartOpen(false)
            navigate('/checkout')
          }} />
      )}
    </div>
  )
}
