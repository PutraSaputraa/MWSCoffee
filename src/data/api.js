import { signInAnonymously } from 'firebase/auth'
import { shop, adminConnection } from './firebase.js'

class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function result(status, body) {
  if (status >= 200 && status < 300 && body) return body
  const message = status === 429 ? 'Terlalu banyak permintaan. Coba sesaat lagi.' : 'Layanan belum bisa dihubungi. Coba lagi.'
  throw new RequestError(status, body?.error || message)
}

async function request(path, init) {
  const response = await fetch(path, { cache: 'no-store', ...init })
  return result(response.status, await response.json().catch(() => null))
}

let guestSignIn
let renewing
let sessionUid

async function getGuest(create) {
  await shop.auth.authStateReady()
  if (shop.auth.currentUser?.isAnonymous) return shop.auth.currentUser
  if (!create) return null
  guestSignIn ??= signInAnonymously(shop.auth).then(({ user }) => user).finally(() => { guestSignIn = null })
  return guestSignIn
}

function renewSession(user) {
  if (renewing?.uid === user.uid) return renewing.promise
  const exchange = { uid: user.uid }
  exchange.promise = user.getIdToken().then((token) => request('/api/guest/session', {
    method: 'POST', headers: { Authorization: `Bearer ${token}` },
  })).then(() => { sessionUid = user.uid }).finally(() => { if (renewing === exchange) renewing = null })
  renewing = exchange
  return exchange.promise
}

async function asGuest(operation, create = false) {
  const user = await getGuest(create)
  if (!user) return null
  if (sessionUid !== user.uid) await renewSession(user)
  try {
    return await operation()
  } catch (error) {
    if (error.status !== 401) throw error
    await renewSession(user)
    return operation()
  }
}

export async function getGuestOrders() {
  return (await asGuest(() => request('/api/guest/orders')))?.orders ?? []
}

export async function getGuestOrder(id) {
  return asGuest(() => request(`/api/guest/orders/${encodeURIComponent(id)}`))
}

export async function recoverAttempt(id) {
  try {
    return await asGuest(() => request(`/api/guest/attempt/${encodeURIComponent(id)}`))
  } catch (error) {
    if (error.status === 404) return null
    throw error
  }
}

function upload(payload, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/guest/orders')
    xhr.setRequestHeader('Content-Type', 'application/json')
    xhr.timeout = 55000
    xhr.responseType = 'json'
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round(event.loaded * 100 / event.total))
    }
    xhr.onload = () => {
      try { resolve(result(xhr.status, xhr.response)) } catch (error) { reject(error) }
    }
    xhr.onerror = xhr.ontimeout = () => reject(new RequestError(0, 'Koneksi terputus saat mengirim. Coba lagi dari checkout.'))
    xhr.send(payload)
  })
}

export async function sendGuestOrder({ proof, ...order }, onProgress) {
  const bytes = new Uint8Array(await proof.arrayBuffer())
  const encoded = bytes.toBase64 ? bytes.toBase64() : await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = reject
    reader.readAsDataURL(proof)
  })
  const payload = JSON.stringify({ ...order, proof: encoded })
  return asGuest(() => upload(payload, onProgress), true)
}

export async function adminRequest(endpoint, { query, body, signal } = {}) {
  const user = adminConnection().auth.currentUser
  if (!user) throw new RequestError(401, 'Sesi admin sudah berakhir.')
  const token = await user.getIdToken()
  const suffix = query ? `?${new URLSearchParams(query)}` : ''
  return request(`/api/admin/${endpoint}${suffix}`, {
    headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) },
    ...(body && { method: 'POST', body: JSON.stringify(body) }),
    signal,
  })
}
