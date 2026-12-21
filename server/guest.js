import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { getStore } from '@netlify/blobs'
import { HttpError, bearer, filter, firestore, readJson, reply, sameOrigin, selection, tokenClaims } from './firestore.js'
import { MAX_LINES, MAX_QUANTITY, orderTotal, sameTransfer, validPhone } from '../src/data/format.js'

export const validId = (input) => typeof input === 'string' && /^[A-Za-z0-9]{20}$/.test(input)
const validAttempt = (input) => typeof input === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(input)
const hash = (input) => createHash('sha256').update(input).digest('hex')

let runtimeSecret

async function guestSecret(create = false) {
  const configured = process.env.MWS_GUEST_SECRET
  if (configured) {
    if (!/^[a-f0-9]{64}$/i.test(configured)) throw new Error('Invalid guest session key')
    return configured
  }
  if (runtimeSecret) return runtimeSecret
  const store = getStore({ name: 'mwscoffee-runtime', consistency: 'strong' })
  const key = 'guest-session-key'
  let stored = await store.get(key)
  if (!stored && create) {
    const generated = randomBytes(32).toString('hex')
    const write = await store.set(key, generated, { onlyIfNew: true })
    stored = write.modified ? generated : await store.get(key)
  }
  if (!stored && !create) return null
  if (!/^[a-f0-9]{64}$/.test(stored ?? '')) throw new Error('Guest session secret unavailable')
  runtimeSecret = stored
  return stored
}

function capability(secret, label) {
  return createHmac('sha256', Buffer.from(secret, 'hex')).update(label).digest('base64url')
}

function equal(first, second) {
  if (typeof first !== 'string') return false
  const supplied = Buffer.from(first)
  const expected = Buffer.from(second)
  return supplied.length === expected.length && timingSafeEqual(supplied, expected)
}

const cookieName = (url) => url.protocol === 'https:' ? '__Host-mws-guest' : 'mws-guest'
const sessionCapability = (key, uid) => capability(key, `session:${uid}`)
const orderCapabilityHash = (key, uid, id) => hash(capability(key, `order:${uid}:${id}`))
const orderId = (uid, attempt) => hash(`order:${uid}:${attempt}`).slice(0, 20)

async function guestSession(request, url) {
  const prefix = `${cookieName(url)}=`
  const cookie = request.headers.get('cookie')?.split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix))
  const [token, proof] = (cookie?.slice(prefix.length) ?? '').split('~')
  const { sub } = tokenClaims(token, 'anonymous')
  const key = await guestSecret()
  if (!key || !equal(proof, sessionCapability(key, sub))) throw new HttpError(401, 'Sesi pesanan tidak valid.')
  return { uid: sub, db: firestore(token), key }
}

async function issueSession(request, url) {
  sameOrigin(request)
  const token = bearer(request)
  const claims = tokenClaims(token, 'anonymous')
  await firestore(token).get(`guestSignals/${claims.sub}`)
  const key = await guestSecret(true)
  const maxAge = Math.max(0, Math.min(3500, Math.floor(claims.exp - Date.now() / 1000)))
  const secure = url.protocol === 'https:' ? '; Secure' : ''
  return reply({ ready: true }, 200, {
    'set-cookie': `${cookieName(url)}=${token}~${sessionCapability(key, claims.sub)}; Max-Age=${maxAge}; Path=/; HttpOnly; SameSite=Lax${secure}`,
  })
}

function accessible(order, uid, key) {
  return order?.ownerUid === uid && (!order.accessHash || equal(order.accessHash, orderCapabilityHash(key, uid, order.id)))
}

function view(order) {
  const { ownerUid, accessHash, updateTime, ...publicOrder } = order
  return publicOrder
}

async function getOrder(db, id) {
  try { return await db.get(`orders/${id}`) } catch (error) {
    // Avoid revealing whether an ID belongs to a different session.
    if (error.status === 403) return null
    throw error
  }
}

async function requireOrder(db, id, uid, key) {
  const order = await getOrder(db, id)
  if (!accessible(order, uid, key)) throw new HttpError(404, 'Pesanan tidak ditemukan di sesi ini.')
  return order
}

export function signalWrite(db, uid, id) {
  return db.write(`guestSignals/${uid}`, { orderId: id }, ['updatedAt'])
}

function orderPayload(body) {
  const { attempt, items, transfer, qrRevision, proof } = body
  const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : ''
  const note = typeof body.note === 'string' ? body.note.trim() : ''
  if (!validAttempt(attempt) || customerName.length < 2 || customerName.length > 80
    || typeof body.phone !== 'string' || !validPhone(body.phone) || note.length > 240
    || !Array.isArray(items) || items.length < 1 || items.length > MAX_LINES
    || !items.every((item) => typeof item?.productId === 'string' && /^[A-Za-z0-9_-]{1,120}$/.test(item.productId))) {
    throw new HttpError(400, 'Periksa lagi nama, nomor HP, dan isi keranjang.')
  }
  if (new Set(items.map(({ productId }) => productId)).size !== items.length
    || !items.every(({ quantity, unitPrice }) => Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_QUANTITY
      && Number.isInteger(unitPrice) && unitPrice > 0)) throw new HttpError(400, 'Jumlah atau harga menu tidak valid.')
  if (typeof proof !== 'string' || proof.length > 734000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(proof)) {
    throw new HttpError(400, 'Unggah bukti pembayaran yang valid.')
  }
  const image = Buffer.from(proof, 'base64')
  if (image.length < 8 || image.length > 550000 || image[0] !== 0xff || image[1] !== 0xd8 || image[2] !== 0xff) {
    throw new HttpError(400, 'Bukti pembayaran harus berupa foto yang valid.')
  }
  return { items, transfer, qrRevision, image, customerName, phone: body.phone, note }
}

async function submitOrder(request, db, uid, key) {
  sameOrigin(request)
  const body = await readJson(request)
  if (!validAttempt(body.attempt)) throw new HttpError(400, 'Referensi checkout tidak valid.')
  const id = orderId(uid, body.attempt)
  const existing = await getOrder(db, id)
  if (accessible(existing, uid, key)) return reply(view(existing))

  const { items, transfer, qrRevision, image, customerName, phone, note } = orderPayload(body)
  const configuration = [db.get('settings/checkout'), ...items.map(({ productId }) => db.get(`products/${productId}`))]
  if (qrRevision) configuration.push(db.get('settings/paymentQr'))
  const [account, ...catalog] = await Promise.all(configuration)
  if (!sameTransfer(account, transfer)) throw new HttpError(409, 'Rekening transfer berubah. Periksa ulang pembayaran.')
  if (qrRevision) {
    const qr = catalog.pop()
    if (!qr?.enabled || qr.revision !== qrRevision || !sameTransfer(qr.transfer, transfer)) {
      throw new HttpError(409, 'QRIS berubah. Periksa ulang pembayaran.')
    }
  }
  const lines = items.map(({ productId, unitPrice, quantity }, index) => {
    const product = catalog[index]
    if (!product?.active || product.price !== unitPrice) throw new HttpError(409, 'Harga atau ketersediaan menu berubah. Periksa keranjang.')
    return { productId, name: product.name, unitPrice, quantity, category: product.category }
  })
  const order = {
    ownerUid: uid, customerName, phone, note, items: lines,
    transfer: { bank: account.bank, holder: account.holder, accountNumber: account.accountNumber },
    total: orderTotal(lines), status: 'pending', paymentStatus: 'pending', rejectionReason: '', cancelReason: '',
    accessHash: orderCapabilityHash(key, uid, id), version: 2,
  }
  const currentDocument = { exists: false }
  try {
    await db.commit([
      db.write(`orders/${id}`, order, ['createdAt', 'updatedAt', 'timeline.pending'], { currentDocument }),
      db.write(`paymentProofs/${id}`, { ownerUid: uid }, [], { bytes: image.toString('base64'), currentDocument }),
      signalWrite(db, uid, id),
    ])
  } catch (error) {
    const confirmed = await getOrder(db, id).catch(() => null)
    if (accessible(confirmed, uid, key)) return reply(view(confirmed))
    if (error.status === 403) throw new HttpError(409, 'Menu atau informasi pembayaran berubah. Periksa kembali.')
    throw error
  }
  return reply(view(await requireOrder(db, id, uid, key)), 201)
}

export async function guestRequest(request) {
  const url = new URL(request.url)
  const route = url.pathname.replace(/\/$/, '')
  if (route === '/api/guest/session' && request.method === 'POST') return issueSession(request, url)

  const { uid, db, key } = await guestSession(request, url)
  if (route === '/api/guest/orders') {
    if (request.method === 'POST') return submitOrder(request, db, uid, key)
    if (request.method === 'GET') {
      const options = {
        where: filter('ownerUid', 'EQUAL', uid),
        select: selection('ownerUid', 'accessHash', 'createdAt', 'items', 'total', 'status', 'paymentStatus'),
      }
      const orders = []
      for await (const order of db.orders(options)) {
        if (accessible(order, uid, key)) orders.push(view(order))
      }
      return reply({ orders })
    }
  }
  if (request.method === 'GET') {
    const attempt = route.match(/^\/api\/guest\/attempt\/([^/]+)$/)?.[1]
    const id = route.match(/^\/api\/guest\/orders\/([^/]+)$/)?.[1]
    if (validAttempt(attempt)) return reply(view(await requireOrder(db, orderId(uid, attempt), uid, key)))
    if (validId(id)) return reply(view(await requireOrder(db, id, uid, key)))
  }
  throw new HttpError(404, 'Halaman tidak ditemukan.')
}
