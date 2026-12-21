import { Coffee, House, ReceiptText, ShoppingBag } from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import Brand from './Brand.jsx'

const primary = [
  { to: '/', label: 'Beranda', icon: House, end: true },
  { to: '/menu', label: 'Menu', icon: Coffee },
  { to: '/about', label: 'Tentang Kami' },
  { to: '/orders', label: 'Pesanan Saya', icon: ReceiptText, orders: true },
]

export function CustomerNav({ count, activeCount }) {
  const { pathname } = useLocation()
  function ordersBadge(item) {
    return item.orders && activeCount > 0 && (
      <span className="active-order-dot"><span className="visually-hidden">{activeCount} pesanan aktif</span></span>
    )
  }
  const cart = { to: '/cart', label: 'Keranjang', icon: ShoppingBag }
  const mobile = [primary[0], primary[1], cart, primary[3]]
  return (
    <>
      <header className="customer-header">
        <div className="shell customer-header-inner">
          <Brand />
          <nav className="customer-links" aria-label="Navigasi utama">
            {primary.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end}>{item.label}{ordersBadge(item)}</NavLink>
            ))}
          </nav>
          <NavLink to="/about" className="mobile-about">Tentang Kami</NavLink>
          <NavLink to="/cart" className="header-cart" data-checkout={pathname === '/checkout' || undefined}>
            <ShoppingBag size={19} strokeWidth={1.7} aria-hidden="true" /> Keranjang
            <span className="cart-count" key={count}>{count}<span className="visually-hidden"> item</span></span>
          </NavLink>
        </div>
      </header>
      <nav className="customer-bottom-nav" aria-label="Navigasi ponsel">
        {mobile.map(({ icon: Icon, ...item }) => (
          <NavLink key={item.to} to={item.to} end={item.end} data-checkout={item.to === '/cart' && pathname === '/checkout' || undefined}>
            <span className="bottom-icon">
              <Icon size={21} strokeWidth={1.7} aria-hidden="true" />
              {item.to === '/cart' && count > 0 && <span className="bottom-count">{count}<span className="visually-hidden"> item</span></span>}
              {ordersBadge(item)}
            </span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </>
  )
}

export function CustomerFooter() {
  return (
    <footer className="site-footer">
      <div className="shell footer-inner">
        <Brand light />
        <nav aria-label="Navigasi footer">
          <Link to="/menu">Menu</Link>
          <Link to="/about">Tentang Kami</Link>
          <Link to="/orders">Pesanan Saya</Link>
        </nav>
      </div>
      <div className="shell footer-bottom">© {new Date().getFullYear()} MWS Coffee</div>
    </footer>
  )
}
