import { useEffect, useState } from 'react'
import { Outlet, useNavigate, useOutletContext } from 'react-router-dom'
import { MAX_LINES, MAX_QUANTITY, orderTotal, readLocal, writeLocal } from '../data/format.js'
import { downloadReceipt } from '../data/receipt.js'
import { watchProducts, watchTransfer } from '../data/store.js'

const cartKey = 'mwscoffee-cart'
const lastOrderKey = 'mwscoffee-last-order'

export function useOrdering() {
  return useOutletContext()
}

export default function OrderingLayout() {
  const navigate = useNavigate()
  const [products, setProducts] = useState(null)
  const [catalogError, setCatalogError] = useState(false)
  const [transfer, setTransfer] = useState({ value: undefined, error: false })
  const [cart, setCart] = useState(() => Object.fromEntries(Object.entries(readLocal(cartKey, {}))
    .filter(([, quantity]) => Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_QUANTITY)))
  const [lastOrder, setLastOrder] = useState(() => readLocal(lastOrderKey, null))

  useEffect(() => {
    const stopProducts = watchProducts((next) => {
      setProducts(next)
      setCatalogError(false)
      const available = new Set(next.filter(({ active }) => active).map(({ id }) => id))
      setCart((current) => Object.keys(current).every((id) => available.has(id))
        ? current
        : Object.fromEntries(Object.entries(current).filter(([id]) => available.has(id))))
    }, () => setCatalogError(true))
    const stopTransfer = watchTransfer(
      (value) => setTransfer({ value, error: false }),
      () => setTransfer({ value: null, error: true }),
    )
    return () => { stopProducts(); stopTransfer() }
  }, [])

  useEffect(() => { writeLocal(cartKey, cart) }, [cart])

  const items = (products ?? [])
    .filter((product) => product.active && cart[product.id] > 0)
    .map((product) => ({ ...product, quantity: cart[product.id], unitPrice: product.price }))
  const count = items.reduce((sum, item) => sum + item.quantity, 0)
  const total = orderTotal(items)

  function changeQuantity(id, delta) {
    if (delta > 0 && !products?.some((product) => product.id === id && product.active)) return false
    if (delta > 0 && !cart[id] && items.length >= MAX_LINES) return false
    setCart((previous) => {
      if (delta > 0 && !previous[id] && Object.keys(previous).length >= MAX_LINES) return previous
      const next = { ...previous }
      const quantity = Math.min(MAX_QUANTITY, (next[id] ?? 0) + delta)
      if (quantity > 0) next[id] = quantity
      else delete next[id]
      return next
    })
    return true
  }

  function completeOrder(order) {
    setLastOrder(order.id)
    writeLocal(lastOrderKey, order.id)
    setCart({})
    writeLocal(cartKey, {})
    navigate(`/nota/${order.id}`, { replace: true })
    void downloadReceipt(order).catch(() => {
      // The receipt page also offers an explicit download.
    })
  }

  return <Outlet context={{ products, catalogError, transfer, cart, items, count, total, lastOrder, changeQuantity, completeOrder }} />
}
