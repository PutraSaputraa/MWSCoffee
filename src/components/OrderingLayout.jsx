import { useCallback, useEffect, useRef, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import { Check } from 'lucide-react'
import { CustomerFooter, CustomerNav } from './CustomerChrome.jsx'
import { getGuestOrders } from '../data/api.js'
import { shop } from '../data/firebase.js'
import { activeStatuses, MAX_LINES, MAX_QUANTITY, orderTotal } from '../data/format.js'
import { rememberOrder, saveCart, useLocalShop } from '../data/localShop.js'
import { downloadReceipt } from '../data/receipt.js'
import { watchGuestSignal, watchProducts, watchTransfer } from '../data/store.js'

export function useOrdering() {
  return useOutletContext()
}

export default function OrderingLayout() {
  const navigate = useNavigate()
  const { pathname, hash } = useLocation()
  const [products, setProducts] = useState(null)
  const [catalogError, setCatalogError] = useState(false)
  const [transfer, setTransfer] = useState({ value: undefined, error: false })
  const [catalogRetry, setCatalogRetry] = useState(0)
  const [notice, setNotice] = useState(null)
  const [orders, setOrders] = useState(null)
  const [ordersError, setOrdersError] = useState(false)
  const [orderRevision, setOrderRevision] = useState(0)
  const refreshOrders = useRef(() => {})
  const main = useRef(null)
  const { cart, draft, preferences } = useLocalShop()

  useEffect(() => {
    if (hash) {
      const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView())
      return () => cancelAnimationFrame(frame)
    }
    window.scrollTo({ top: 0, behavior: 'instant' })
    main.current?.focus({ preventScroll: true })
  }, [pathname, hash])

  useEffect(() => watchProducts((next) => {
    setProducts(next)
    setCatalogError(false)
  }, () => setCatalogError(true)), [catalogRetry])

  useEffect(() => watchTransfer(
    (value) => setTransfer({ value, error: false }),
    () => setTransfer({ value: null, error: true }),
  ), [])

  useEffect(() => {
    if (pathname === '/orders') refreshOrders.current()
  }, [pathname])

  useEffect(() => {
    let alive = true
    let version = 0
    let stopSignal = () => {}
    async function load() {
      const revision = ++version
      try {
        const next = await getGuestOrders()
        if (!alive || version !== revision) return
        setOrders(next)
        setOrdersError(false)
      } catch {
        if (alive && version === revision) setOrdersError(true)
      }
    }
    function refresh() {
      setOrderRevision((value) => value + 1)
      void load()
    }
    refreshOrders.current = refresh
    const stopAuth = onAuthStateChanged(shop.auth, (user) => {
      stopSignal()
      if (user?.isAnonymous) {
        let seen = false
        stopSignal = watchGuestSignal(user.uid, () => {
          if (seen) refresh()
          seen = true
        }, () => {})
      }
      refresh()
    })
    function checkVisible() {
      if (document.visibilityState === 'visible' && shop.auth.currentUser?.isAnonymous) refresh()
    }
    window.addEventListener('focus', checkVisible)
    const timer = window.setInterval(checkVisible, 65000)
    return () => {
      alive = false
      stopAuth()
      stopSignal()
      window.removeEventListener('focus', checkVisible)
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(null), 2400)
    return () => window.clearTimeout(timer)
  }, [notice])

  const items = (products ?? [])
    .filter((product) => cart[product.id] > 0)
    .map((product) => ({ ...product, quantity: cart[product.id], unitPrice: product.price }))
  const available = items.filter((item) => item.active)
  const missing = products ? Object.keys(cart).filter((id) => !items.some((item) => item.id === id)) : []
  const count = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0)
  const activeOrders = orders?.filter(({ status }) => activeStatuses.includes(status)) ?? []

  function changeQuantity(id, delta) {
    const quantity = cart[id] ?? 0
    if (delta > 0 && (!products?.some((product) => product.id === id && product.active) || quantity >= MAX_QUANTITY)) return false
    if (delta > 0 && !quantity && Object.keys(cart).length >= MAX_LINES) {
      setNotice({ success: false, text: `Maksimal ${MAX_LINES} jenis menu dalam satu pesanan.` })
      return false
    }
    const next = { ...cart }
    if (quantity + delta > 0) next[id] = quantity + delta
    else delete next[id]
    saveCart(next)
    return true
  }

  function addProduct(product) {
    if (changeQuantity(product.id, 1)) setNotice({ success: true, text: `${product.name} ditambahkan.` })
  }

  const completeOrder = useCallback((order, attempt, signature) => {
    rememberOrder(order.id, attempt, signature)
    refreshOrders.current()
    navigate(`/orders/${order.id}`, { replace: true })
    void downloadReceipt(order).catch(() => {})
  }, [navigate])

  return (
    <div className="customer-site">
      <a href="#customer-main" className="skip-link">Langsung ke konten</a>
      <CustomerNav count={count} activeCount={activeOrders.length} />
      <main id="customer-main" ref={main} tabIndex={-1}>
        <Outlet context={{
          products, catalogError, retryCatalog: () => setCatalogRetry((value) => value + 1), transfer,
          cart, draft, preferences, items, available, missing, count, total: orderTotal(available),
          orders, ordersError, activeOrders, orderRevision, refreshOrders: () => refreshOrders.current(),
          addProduct, changeQuantity,
          removeMissing: () => saveCart(Object.fromEntries(Object.entries(cart).filter(([id]) => !missing.includes(id)))),
          completeOrder,
        }} />
      </main>
      <CustomerFooter />
      <div className={pathname === '/menu' && count ? 'toast-space menu-toast' : 'toast-space'} role="status">
        {notice && (pathname === '/' || pathname === '/menu') && (
          <div className="toast">{notice.success && <Check size={17} />}{notice.text}</div>
        )}
      </div>
    </div>
  )
}
