import { useSyncExternalStore } from 'react'
import { MAX_LINES, MAX_QUANTITY } from './format.js'

const key = 'mwscoffee-shop'
const schema = 2
const day = 86400000
const isOrderId = (id) => typeof id === 'string' && /^[A-Za-z0-9]{20}$/.test(id)
const isProductId = (id) => /^[A-Za-z0-9_-]{1,120}$/.test(id)
const isFresh = (date, days) => Number.isFinite(date) && date <= Date.now() && Date.now() - date < days * day
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/

function cleanCart(cart) {
  if (!cart || typeof cart !== 'object' || Array.isArray(cart)) return {}
  return Object.fromEntries(Object.entries(cart)
    .filter(([id, count]) => isProductId(id) && Number.isInteger(count) && count >= 1 && count <= MAX_QUANTITY)
    .slice(0, MAX_LINES))
}

function clean(value) {
  if (value?.version !== schema) return { version: schema, cart: {}, cartAt: 0, draft: null, refs: [], preferences: {} }
  const draft = value.draft
  return {
    version: schema,
    cart: isFresh(value.cartAt, 30) ? cleanCart(value.cart) : {},
    cartAt: value.cartAt,
    draft: isFresh(draft?.createdAt, draft?.sending ? 30 : 2) && typeof draft.signature === 'string' && draft.signature.length <= 1100
      && typeof draft.attempt === 'string' && uuid.test(draft.attempt)
      ? { signature: draft.signature, attempt: draft.attempt, createdAt: draft.createdAt, sending: draft.sending === true,
        stage: Number.isInteger(draft.stage) && draft.stage >= 0 && draft.stage <= 3 ? draft.stage : 0 } : null,
    refs: Array.isArray(value.refs) ? value.refs.filter((ref) => isOrderId(ref?.id) && isFresh(ref?.at, 365)).slice(0, 100) : [],
    preferences: {
      category: ['all', 'coffee', 'non-coffee', 'pastry'].includes(value.preferences?.category) ? value.preferences.category : 'all',
      ordersTab: value.preferences?.ordersTab === 'history' ? 'history' : 'active',
      compactAdmin: value.preferences?.compactAdmin === true,
    },
  }
}

function read() {
  try {
    const stored = localStorage.getItem(key)
    if (stored) return clean(JSON.parse(stored))
    const legacyCart = JSON.parse(localStorage.getItem('mwscoffee-cart') ?? 'null')
    const legacyOrder = JSON.parse(localStorage.getItem('mwscoffee-last-order') ?? 'null')
    const now = Date.now()
    return clean({ version: schema, cart: legacyCart, cartAt: now, refs: isOrderId(legacyOrder) ? [{ id: legacyOrder, at: now }] : [] })
  } catch {
    return clean(null)
  }
}

let state = read()
const listeners = new Set()

function publish(next) {
  state = next
  listeners.forEach((listener) => listener())
}

window.addEventListener('storage', (event) => {
  if (event.key === key || event.key === null) publish(read())
})

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useLocalShop() {
  return useSyncExternalStore(subscribe, () => state)
}

function update(change) {
  const next = clean(change(state))
  try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* Ordering still works in memory. */ }
  publish(next)
}

export function saveCart(cart) {
  update((previous) => ({ ...previous, cart, cartAt: Date.now() }))
}

export function setShopPreference(key, value) {
  update((previous) => ({ ...previous, preferences: { ...previous.preferences, [key]: value } }))
}

export function cartSignature(cart) {
  return JSON.stringify(Object.entries(cart).sort(([first], [second]) => first.localeCompare(second)))
}

export function saveCheckoutStage(signature, stage) {
  update((previous) => {
    if (previous.draft?.sending) return previous
    const draft = previous.draft?.signature === signature ? previous.draft : {
      signature, attempt: crypto.randomUUID(), createdAt: Date.now(),
    }
    return { ...previous, draft: { ...draft, stage } }
  })
}

export function markCheckout(signature) {
  const reserve = () => {
    const latest = read()
    const draft = latest.draft?.signature === signature ? latest.draft
      : state.draft?.signature === signature ? state.draft
        : { signature, attempt: crypto.randomUUID(), createdAt: Date.now() }
    update((previous) => ({ ...previous, draft: { ...draft, sending: true } }))
    return draft.attempt
  }
  return navigator.locks ? navigator.locks.request('mwscoffee-checkout', reserve) : Promise.resolve(reserve())
}

export function rememberOrder(id, attempt, signature) {
  update((previous) => {
    const clear = signature === cartSignature(previous.cart)
    return {
      ...previous,
      cart: clear ? {} : previous.cart,
      draft: previous.draft?.attempt === attempt ? null : previous.draft,
      refs: [{ id, at: Date.now() }, ...previous.refs.filter((ref) => ref.id !== id)],
    }
  })
}
