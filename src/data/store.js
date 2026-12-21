import {
  Bytes, collection, doc, getDocFromServer, limit, onSnapshot, orderBy, query,
  runTransaction, setDoc, updateDoc, writeBatch,
} from 'firebase/firestore'
import { adminConnection, shop } from './firebase.js'
import { sampleProducts } from './catalog.js'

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

export function watchAdminOrder(id, onChange, onError) {
  const { db } = adminConnection()
  return onSnapshot(doc(db, 'orders', id), (snapshot) => onChange(snapshot.exists() ? asOrder(snapshot) : null), onError)
}

export function watchAdminActivity(onChange, onError) {
  const { db } = adminConnection()
  const latest = query(collection(db, 'orders'), orderBy('updatedAt', 'desc'), limit(1))
  return onSnapshot(latest, onChange, onError)
}

export function watchGuestSignal(uid, onChange, onError) {
  return onSnapshot(doc(shop.db, 'guestSignals', uid), onChange, onError)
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

export function updateTransfer(transfer) {
  const { db } = adminConnection()
  return setDoc(doc(db, 'settings', 'checkout'), transfer)
}

export async function saveProduct(product, previous, photo) {
  const { db } = adminConnection()
  const ref = previous ? doc(db, 'products', previous.id) : doc(collection(db, 'products'))
  const photoRef = doc(db, 'productPhotos', ref.id)
  const batch = writeBatch(db)
  let next = product

  if (photo) {
    const revision = doc(collection(db, 'productPhotos')).id
    const image = Bytes.fromUint8Array(new Uint8Array(await photo.arrayBuffer()))
    batch.set(photoRef, { image, revision })
    next = { ...product, image: `upload:${ref.id}:${revision}` }
  } else if (previous?.image.startsWith('upload:') && product.image !== previous.image) {
    batch.delete(photoRef)
  }

  if (!previous) {
    batch.set(ref, next)
    return batch.commit()
  }

  const changes = Object.fromEntries(Object.entries(next)
    .filter(([field, value]) => value !== previous[field]))
  if (Object.keys(changes).length > 0) {
    batch.update(ref, changes)
    await batch.commit()
  }
}

const photos = new Map()

export function fetchProductPhoto(id, revision) {
  const key = `${id}:${revision}`
  if (photos.has(key)) return photos.get(key)
  const request = getDocFromServer(doc(shop.db, 'productPhotos', id))
    .then((snapshot) => {
      const data = snapshot.data()
      if (data?.revision !== revision) throw new Error('Foto ini sudah diganti.')
      return new Blob([data.image.toUint8Array()], { type: 'image/webp' })
    })
    .catch((error) => {
      photos.delete(key)
      throw error
    })
  if (photos.size >= 24) photos.delete(photos.keys().next().value)
  photos.set(key, request)
  return request
}

export function watchPaymentQr(onChange, onError, staff = false) {
  const { db } = staff ? adminConnection() : shop
  return onSnapshot(doc(db, 'settings', 'paymentQr'), (snapshot) => {
    const data = snapshot.data()
    onChange(data ? { ...data, image: new Blob([data.image.toUint8Array()], { type: 'image/webp' }) } : null)
  }, onError)
}

export async function savePaymentQr({ image, merchant }, transfer) {
  const { db } = adminConnection()
  const payload = Bytes.fromUint8Array(new Uint8Array(await image.arrayBuffer()))
  const revision = doc(collection(db, 'settings')).id
  return setDoc(doc(db, 'settings', 'paymentQr'), { image: payload, merchant, transfer, revision, enabled: true })
}

export function setPaymentQrEnabled(enabled) {
  const { db } = adminConnection()
  return updateDoc(doc(db, 'settings', 'paymentQr'), { enabled })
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
