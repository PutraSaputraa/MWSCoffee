export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

const codeFor = {
  401: 'Sesi telah berakhir. Coba lagi.',
  403: 'Akses tidak diizinkan.',
  404: 'Pesanan tidak ditemukan.',
  409: 'Data baru berubah. Muat ulang dan coba lagi.',
  429: 'Terlalu banyak permintaan. Coba lagi sebentar.',
}

export function reply(data, status = 200, headers = {}) {
  return Response.json(data, {
    status,
    headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers },
  })
}

export function sendError(error) {
  if (error instanceof HttpError) return reply({ error: error.message }, error.status)
  console.error('MWSCoffee API request failed', error.name)
  return reply({ error: 'Layanan sementara tidak tersedia. Coba lagi.' }, 503)
}

export async function readJson(request, maxBytes = 810000) {
  const declared = Number(request.headers.get('content-length'))
  if (declared > maxBytes) throw new HttpError(413, 'Ukuran data terlalu besar.')
  const data = await request.arrayBuffer()
  if (data.byteLength > maxBytes) throw new HttpError(413, 'Ukuran data terlalu besar.')
  try {
    const body = JSON.parse(new TextDecoder().decode(data))
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error()
    return body
  } catch {
    throw new HttpError(400, 'Data yang dikirim tidak valid.')
  }
}

export function sameOrigin(request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    throw new HttpError(403, 'Permintaan harus berasal dari situs MWS Coffee.')
  }
}

const project = () => process.env.MWS_FIREBASE_PROJECT || 'mwscoffee-8271f'

export function tokenClaims(token, provider) {
  if (!token || token.length > 3000 || !/^[\w-]+\.[\w-]+\.[\w-]*$/.test(token)) {
    throw new HttpError(401, codeFor[401])
  }
  let claims
  try { claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()) } catch {
    throw new HttpError(401, codeFor[401])
  }
  // The upstream Firestore request validates the token signature and authorizes its UID.
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(claims?.sub ?? '') || claims.aud !== project()
    || claims.iss !== `https://securetoken.google.com/${project()}`
    || claims.firebase?.sign_in_provider !== provider || !(claims.exp > Date.now() / 1000)) {
    throw new HttpError(401, codeFor[401])
  }
  return claims
}

export function bearer(request) {
  return request.headers.get('authorization')?.match(/^Bearer ([\w.-]+)$/)?.[1]
}

export function value(input) {
  if (input instanceof Date) return { timestampValue: input.toISOString() }
  if (input === null) return { nullValue: null }
  if (typeof input === 'number') return Number.isInteger(input) ? { integerValue: String(input) } : { doubleValue: input }
  if (typeof input === 'boolean') return { booleanValue: input }
  if (typeof input === 'string') return { stringValue: input }
  if (Array.isArray(input)) return { arrayValue: { values: input.map(value) } }
  return { mapValue: { fields: fields(input) } }
}

const fields = (record) => Object.fromEntries(Object.entries(record).map(([key, item]) => [key, value(item)]))
const unpack = (record = {}) => Object.fromEntries(Object.entries(record).map(([key, item]) => [key, plain(item)]))

function plain(item) {
  if ('integerValue' in item) return Number(item.integerValue)
  if ('mapValue' in item) return unpack(item.mapValue.fields)
  if ('arrayValue' in item) return (item.arrayValue.values ?? []).map(plain)
  return Object.values(item)[0]
}

function document(data) {
  return data?.name ? { ...unpack(data.fields), id: data.name.split('/').at(-1), updateTime: data.updateTime } : null
}

export const filter = (path, op, input) => ({ fieldFilter: { field: { fieldPath: path }, op, value: value(input) } })
export const all = (...filters) => ({ compositeFilter: { op: 'AND', filters } })
export const selection = (...paths) => ({ fields: paths.map((fieldPath) => ({ fieldPath })) })
export const sortBy = (fieldPath, direction = 'DESCENDING') => ({ field: { fieldPath }, direction })
const serverTimes = (paths) => paths.map((fieldPath) => ({ fieldPath, setToServerValue: 'REQUEST_TIME' }))

export function firestore(token) {
  const origin = process.env.FIRESTORE_EMULATOR_HOST
    ? `http://${process.env.FIRESTORE_EMULATOR_HOST}` : 'https://firestore.googleapis.com'
  const prefix = `projects/${project()}/databases/(default)/documents`

  async function request(path, body) {
    const response = await fetch(`${origin}/v1/${prefix}${path}`, {
      headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) },
      ...(body && { method: 'POST', body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(20000),
    })
    const data = await response.json()
    if (!response.ok) {
      const status = data.error?.status
      if (status === 'ALREADY_EXISTS' || status === 'ABORTED' || status === 'FAILED_PRECONDITION') {
        throw new HttpError(409, codeFor[409])
      }
      if (response.status in codeFor) throw new HttpError(response.status, codeFor[response.status])
      throw new Error('Firestore request failed')
    }
    return data
  }

  function write(path, data, clocks = [], conditions = {}) {
    const { mask, currentDocument, bytes } = conditions
    const encoded = fields(data)
    if (bytes) encoded.image = { bytesValue: bytes }
    return {
      update: { name: `${prefix}/${path}`, fields: encoded },
      ...(currentDocument && { currentDocument }),
      ...(mask && { updateMask: { fieldPaths: mask } }),
      ...(clocks.length && { updateTransforms: serverTimes(clocks) }),
    }
  }

  return {
    async get(path) {
      try { return document(await request(`/${path}`)) } catch (error) {
        if (error.status === 404) return null
        throw error
      }
    },
    async query(collection, options = {}) {
      const rows = await request(':runQuery', { structuredQuery: { from: [{ collectionId: collection }], ...options } })
      return rows.map((row) => document(row.document)).filter(Boolean)
    },
    async *orders(options = {}) {
      const limit = 250
      const orderBy = [sortBy('createdAt'), sortBy('__name__')]
      let startAt
      let readTime
      for (;;) {
        const rows = await request(':runQuery', {
          structuredQuery: { from: [{ collectionId: 'orders' }], ...options, orderBy, limit, ...(startAt && { startAt }) },
          ...(readTime && { readTime }),
        })
        readTime ??= rows.find((row) => row.readTime)?.readTime
        const docs = rows.filter((row) => row.document)
        for (const row of docs) yield document(row.document)
        if (docs.length < limit) break
        const last = docs.at(-1).document
        startAt = { before: false, values: [last.fields.createdAt, { referenceValue: last.name }] }
      }
    },
    write,
    commit: (writes) => request(':commit', { writes }),
  }
}

export async function adminDatabase(request) {
  const token = bearer(request)
  const { sub } = tokenClaims(token, 'password')
  const db = firestore(token)
  if ((await db.get(`admins/${sub}`))?.allowed !== true) throw new HttpError(403, codeFor[403])
  return db
}
