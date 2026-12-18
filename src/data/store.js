import { signInAnonymously } from 'firebase/auth'
import {
  Bytes, collection, doc, getDocFromServer, limit, onSnapshot, orderBy, query,
  runTransaction, serverTimestamp, setDoc, updateDoc, writeBatch,
} from 'firebase/firestore'
import { adminConnection, shop } from './firebase.js'
import { sampleProducts } from './catalog.js'
import { matchesPickup, orderTotal } from './format.js'

const asProduct = (snapshot) => ({ id: snapshot.id, ...snapshot.data() })
const asOrder = (snapshot) => ({ id: snapshot.id, ...snapshot.data({ serverTimestamps: 'estimate' }) })
const sortProducts = (a, b) => a.position - b.position || a.name.localeCompare(b.name, 'id')

export function watchProducts(onChange, onError, staff = false) {
  const { db } = staff ? adminConnection() : shop
  return onSnapshot(collection(db, 'products'), { includeMetadataChanges: true }, (snapshot) => {
    if (snapshot.empty && snapshot.metadata.fromCache) return
    onChange(snapshot.docs.map(asProduct).sort(sortProducts))
  }, onError)
}

export function watchTransfer(onChange, onError, staff = false) {
  const { db } = staff ? adminConnection() : shop
  return onSnapshot(doc(db, 'settings', 'checkout'), (snapshot) => {
    onChange(snapshot.data() ?? null)
  }, onError)
}

export function watchOrder(id, onChange, onError) {
  return onSnapshot(doc(shop.db, 'orders', id), { includeMetadataChanges: true }, (snapshot) => {
    if (!snapshot.metadata.hasPendingWrites && (snapshot.exists() || !snapshot.metadata.fromCache)) {
      onChange(snapshot.exists() ? asOrder(snapshot) : null)
    }
  }, onError)
}

export function watchOrders(count, onChange, onError) {
  const { db } = adminConnection()
  const orders = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(count))
  return onSnapshot(orders, (snapshot) => onChange(snapshot.docs.map(asOrder)), onError)
}

let guestSignIn

async function guestAccount() {
  await shop.auth.authStateReady()
  if (shop.auth.currentUser?.isAnonymous) return shop.auth.currentUser

  guestSignIn ??= signInAnonymously(shop.auth)
    .then(({ user }) => user)
    .finally(() => { guestSignIn = null })
  return guestSignIn
}

export function createOrderId() {
  return doc(collection(shop.db, 'orders')).id
}

export async function submitOrder({ id, customerName, phone, items, transfer, proof }) {
  const { uid: ownerUid } = await guestAccount()
  const orderRef = doc(shop.db, 'orders', id)
  const order = {
    ownerUid, customerName, phone, items, transfer,
    total: orderTotal(items), status: 'pending', rejectionReason: '',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }

  const batch = writeBatch(shop.db)
  batch.set(orderRef, order)
  batch.set(doc(shop.db, 'paymentProofs', id), {
    ownerUid,
    image: Bytes.fromUint8Array(new Uint8Array(await proof.arrayBuffer())),
  })

  try {
    await batch.commit()
    return { ...order, id, createdAt: new Date(), updatedAt: new Date() }
  } catch (error) {
    // A retry after a lost acknowledgement can recover the original order.
    const existing = await getDocFromServer(orderRef).catch(() => null)
    if (existing?.exists() && existing.data().ownerUid === ownerUid) return asOrder(existing)
    throw error
  }
}

export async function verifyAdmin(user) {
  if (!user || user.isAnonymous) return false
  const { db } = adminConnection()
  const snapshot = await getDocFromServer(doc(db, 'admins', user.uid))
  return snapshot.data()?.allowed === true
}

export async function fetchProof(id) {
  const { db } = adminConnection()
  const snapshot = await getDocFromServer(doc(db, 'paymentProofs', id))
  const bytes = snapshot.data()?.image.toUint8Array()
  return bytes ? new Blob([bytes], { type: 'image/jpeg' }) : null
}

export async function changeOrderStatus(order, status, { rejectionReason = '', pickup = '' } = {}) {
  const { db } = adminConnection()
  const ref = doc(db, 'orders', order.id)
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref)
    if (!snapshot.exists() || snapshot.data().status !== order.status) {
      throw new Error('Status pesanan sudah berubah. Cek kembali sebelum melanjutkan.')
    }
    const current = asOrder(snapshot)
    if (status === 'completed' && !matchesPickup(current, pickup)) {
      throw new Error('Kode nota atau nomor HP tidak cocok.')
    }
    transaction.update(ref, { status, rejectionReason, updatedAt: serverTimestamp() })
  })
}

export function updateTransfer(transfer) {
  const { db } = adminConnection()
  return setDoc(doc(db, 'settings', 'checkout'), transfer)
}

export async function saveProduct(product, previous) {
  const { db } = adminConnection()
  if (!previous) return setDoc(doc(collection(db, 'products')), product)

  const changes = Object.fromEntries(Object.entries(product)
    .filter(([field, value]) => value !== previous[field]))
  if (Object.keys(changes).length > 0) {
    await updateDoc(doc(db, 'products', previous.id), changes)
  }
}

export function setProductActive(id, active) {
  const { db } = adminConnection()
  return updateDoc(doc(db, 'products', id), { active })
}

export function seedSampleProducts() {
  const { db } = adminConnection()
  return runTransaction(db, async (transaction) => {
    const seeds = sampleProducts.map(({ id, ...data }) => ({ ref: doc(db, 'products', id), data }))
    const existing = await Promise.all(seeds.map(({ ref }) => transaction.get(ref)))
    seeds.forEach(({ ref, data }, index) => {
      if (!existing[index].exists()) transaction.set(ref, data)
    })
  })
}
