import { activeStatuses, matchesPickup, nationalPhone, nextStatuses, orderCode, statusLabels, verifiedStatuses } from '../../src/data/format.js'
import { dayLength, startDay } from '../../src/data/period.js'
import { dateWhere, operationalOverview, salesAnalytics } from '../../server/analytics.js'
import { adminDatabase, HttpError, readJson, reply, sameOrigin, selection, sendError } from '../../server/firestore.js'
import { signalWrite, validId } from '../../server/guest.js'

export const config = {
  path: ['/api/admin/orders', '/api/admin/order-status/:id', '/api/admin/analytics', '/api/admin/operations'],
  rateLimit: { windowLimit: 90, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}

const pageSize = 18

async function orderList(db, search) {
  const status = search.get('status') || 'all'
  const term = (search.get('q') ?? '').slice(0, 100).trim().toLowerCase()
  const phone = nationalPhone(term)
  const sort = search.get('sort') || 'priority'
  const from = search.get('from')
  const to = search.get('to')
  const start = startDay(from)
  const end = startDay(to)
  if ((from && start === undefined) || (to && end === undefined) || (start > end)) {
    throw new HttpError(400, 'Rentang tanggal tidak valid.')
  }
  if (status !== 'all' && !Object.hasOwn(statusLabels, status)) throw new HttpError(400, 'Status pesanan tidak valid.')
  const counts = { all: 0, ...Object.fromEntries(Object.keys(statusLabels).map((key) => [key, 0])) }
  const orders = []
  const where = dateWhere(start, end === undefined ? undefined : end + dayLength)
  for await (const order of db.orders({
    ...(where && { where }),
    select: selection('customerName', 'phone', 'total', 'status', 'createdAt'),
  })) {
    const matches = !term || order.customerName?.toLowerCase().includes(term) || orderCode(order.id).toLowerCase().includes(term)
      || order.id.toLowerCase() === term || (phone.length >= 3 && order.phone?.includes(phone))
    if (!matches) continue
    counts.all += 1
    if (Object.hasOwn(statusLabels, order.status)) counts[order.status] += 1
    if (status === 'all' || order.status === status) orders.push(order)
  }
  if (sort === 'oldest') orders.reverse()
  if (sort === 'highest') orders.sort((first, second) => second.total - first.total)
  if (sort === 'priority') orders.sort((first, second) => priority(first.status) - priority(second.status))
  const pages = Math.max(1, Math.ceil(orders.length / pageSize))
  const page = Math.min(pages, Math.max(1, Number.parseInt(search.get('page'), 10) || 1))
  return { counts, orders: orders.slice((page - 1) * pageSize, page * pageSize), page, pages, total: orders.length }
}

const priority = (status) => activeStatuses.includes(status) ? activeStatuses.indexOf(status) : activeStatuses.length

async function updateStatus(request, db, id) {
  sameOrigin(request)
  const body = await readJson(request, 4096)
  const order = await db.get(`orders/${id}`)
  if (!order) throw new HttpError(404, 'Pesanan tidak ditemukan.')
  if (body.previous !== order.status || !nextStatuses[order.status]?.includes(body.status)) {
    throw new HttpError(409, 'Status pesanan sudah berubah. Muat ulang sebelum melanjutkan.')
  }
  if (body.status === 'preparing' && !(await db.get(`paymentProofs/${id}`))?.image) {
    throw new HttpError(409, 'Bukti pembayaran belum tersedia.')
  }
  if (body.status === 'completed' && (typeof body.pickup !== 'string' || !matchesPickup(order, body.pickup))) {
    throw new HttpError(400, 'Kode nota atau nomor HP tidak cocok.')
  }
  const reason = typeof body.reason === 'string' ? body.reason.trim() : ''
  if (['rejected', 'cancelled'].includes(body.status) && (reason.length < 2 || reason.length > 200)) {
    throw new HttpError(400, 'Isi alasan dengan 2 sampai 200 karakter.')
  }
  const status = body.status
  const fields = {
    status,
    paymentStatus: verifiedStatuses.includes(status) ? 'verified' : status,
    rejectionReason: status === 'rejected' ? reason : '',
    cancelReason: status === 'cancelled' ? reason : '',
  }
  const writes = [db.write(`orders/${id}`, fields, ['updatedAt', `timeline.${status}`], {
    currentDocument: { updateTime: order.updateTime }, mask: Object.keys(fields),
  })]
  if (/^[A-Za-z0-9_-]{1,128}$/.test(order.ownerUid ?? '')) writes.push(signalWrite(db, order.ownerUid, id))
  await db.commit(writes)
  return reply({ updated: true })
}

export default async function handler(request) {
  try {
    const db = await adminDatabase(request)
    const { pathname, searchParams } = new URL(request.url)
    const id = pathname.match(/^\/api\/admin\/order-status\/([^/]+)$/)?.[1]
    if (request.method === 'POST' && validId(id)) return await updateStatus(request, db, id)
    if (request.method === 'GET' && pathname === '/api/admin/orders') return reply(await orderList(db, searchParams))
    if (request.method === 'GET' && pathname === '/api/admin/analytics') return reply(await salesAnalytics(db, searchParams))
    if (request.method === 'GET' && pathname === '/api/admin/operations') return reply(await operationalOverview(db))
    throw new HttpError(404, 'Halaman tidak ditemukan.')
  } catch (error) {
    return sendError(error)
  }
}
