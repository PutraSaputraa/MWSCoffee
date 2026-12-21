import { categoryLabel } from '../src/data/catalog.js'
import { activeStatuses, paymentState } from '../src/data/format.js'
import { dayLength, jakartaDay, jakartaHour, periodRange } from '../src/data/period.js'
import { HttpError, all, filter, selection, sortBy } from './firestore.js'

const hourMs = 3600000
const dayLabel = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' })
const monthLabel = new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' })
const hourLabel = (hour) => `${String(hour).padStart(2, '0')}.00`
const metrics = () => ({ orders: 0, revenue: 0, completed: 0, cancelled: 0, average: 0, units: 0, paid: 0 })

export function dateWhere(from, to) {
  const filters = []
  if (from !== undefined) filters.push(filter('createdAt', 'GREATER_THAN_OR_EQUAL', new Date(from)))
  if (to !== undefined) filters.push(filter('createdAt', 'LESS_THAN', new Date(to)))
  if (filters.length === 2) return all(...filters)
  return filters[0]
}

function verifiedRevenue(order) {
  if (paymentState(order) !== 'verified' || ['pending', 'rejected', 'cancelled'].includes(order.status)) return 0
  return Math.max(0, (order.total ?? 0) - Math.max(0, order.refundedAmount ?? 0))
}

function count(order, summary, revenue) {
  summary.orders += 1
  if (order.status === 'completed') summary.completed += 1
  if (order.status === 'cancelled') summary.cancelled += 1
  if (revenue > 0) {
    summary.revenue += revenue
    summary.paid += 1
    summary.units += order.items.reduce((sum, item) => sum + item.quantity, 0)
  }
  return summary
}

function seriesFor(range, grouping) {
  const buckets = new Map()
  const days = (range.to - range.from) / dayLength
  const sharedHours = grouping === 'hour' && days > 7
  function describe(time) {
    const day = jakartaDay(time)
    const hour = jakartaHour(time)
    if (grouping === 'hour') return sharedHours
      ? [String(hour), hourLabel(hour), hourLabel(hour)]
      : [`${day}T${hour}`, `${dayLabel.format(time)}, ${hourLabel(hour)}`, days > 1 && hour === 0 ? dayLabel.format(time) : hourLabel(hour)]
    if (grouping === 'year') return [day.slice(0, 4), day.slice(0, 4)]
    if (grouping === 'month') return [day.slice(0, 7), monthLabel.format(time)]
    return [day, dayLabel.format(time)]
  }
  if (sharedHours) {
    for (let hour = 0; hour < 24; hour += 1) buckets.set(String(hour), { label: hourLabel(hour), orders: 0, revenue: 0 })
  } else {
    const step = grouping === 'hour' ? hourMs : dayLength
    for (let time = range.from; time < range.to; time += step) {
      const [key, label, tick = label] = describe(time)
      if (!buckets.has(key)) buckets.set(key, { label, tick, orders: 0, revenue: 0 })
    }
  }
  return {
    sharedHours,
    points: () => [...buckets.values()],
    add(time, revenue) {
      const bucket = buckets.get(describe(time)[0])
      if (bucket) {
        bucket.orders += 1
        bucket.revenue += revenue
      }
    },
  }
}

function percentages(current, before) {
  return Object.fromEntries(Object.keys(current).map((key) => [
    key, before[key] === 0 ? (current[key] === 0 ? 0 : null) : Math.round((current[key] - before[key]) * 1000 / before[key]) / 10,
  ]))
}

function addProducts(order, revenue, tally, catalog) {
  let assigned = 0
  for (const [index, line] of order.items.entries()) {
    const latest = catalog.get(line.productId)
    const row = tally.get(line.productId) ?? {
      id: line.productId, name: latest?.name ?? line.name, image: latest?.image ?? '',
      units: 0, revenue: 0, categories: {},
    }
    const part = index === order.items.length - 1 ? revenue - assigned : Math.floor(revenue * line.quantity * line.unitPrice / order.total)
    assigned += part
    const label = line.category || latest?.category
    row.units += line.quantity
    row.revenue += part
    const category = label ? categoryLabel(label) : 'Tanpa kategori'
    row.categories[category] = (row.categories[category] ?? 0) + line.quantity
    tally.set(line.productId, row)
  }
}

export async function salesAnalytics(db, search) {
  const range = periodRange(search.get('period') || 'today', search.get('from'), search.get('to'))
  if (!range) throw new HttpError(400, 'Pilih rentang tanggal yang valid, hingga lima tahun.')
  const days = (range.to - range.from) / dayLength
  const grouping = search.get('group') || (days > 90 ? 'month' : days === 1 ? 'hour' : 'day')
  if (!['hour', 'day', 'month', 'year'].includes(grouping)) throw new HttpError(400, 'Pengelompokan grafik tidak valid.')
  const series = seriesFor(range, grouping)
  const peak = Array.from({ length: 24 }, (_, hour) => ({ label: hourLabel(hour), value: 0 }))
  const current = metrics()
  const prior = metrics()
  const products = new Map()
  const catalog = new Map((await db.query('products', { select: selection('name', 'image', 'category') })).map((item) => [item.id, item]))
  for await (const order of db.orders({
    where: dateWhere(range.previous, range.to),
    select: selection('createdAt', 'status', 'paymentStatus', 'total', 'refundedAmount', 'items'),
  })) {
    const created = Date.parse(order.createdAt)
    const revenue = verifiedRevenue(order)
    if (created < range.from) {
      count(order, prior, revenue)
    } else {
      count(order, current, revenue)
      series.add(created, revenue)
      peak[jakartaHour(created)].value += 1
      if (revenue > 0) addProducts(order, revenue, products, catalog)
    }
  }
  current.average = current.paid ? Math.round(current.revenue / current.paid) : 0
  prior.average = prior.paid ? Math.round(prior.revenue / prior.paid) : 0
  const categories = {}
  const bestSellers = [...products.values()].sort((first, second) => second.units - first.units || second.revenue - first.revenue)
  for (const product of bestSellers) {
    for (const [label, units] of Object.entries(product.categories)) categories[label] = (categories[label] ?? 0) + units
  }
  return {
    range, grouping, sharedHours: series.sharedHours, current, changes: percentages(current, prior),
    points: series.points(), peak, categories: Object.entries(categories).map(([label, value]) => ({ label, value })),
    bestSellers: bestSellers.slice(0, 6).map(({ categories: breakdown, ...product }) => product),
  }
}

const summaryFields = selection('createdAt', 'customerName', 'total', 'status')

export async function operationalOverview(db) {
  const [active, recent] = await Promise.all([
    db.query('orders', { where: filter('status', 'IN', activeStatuses), select: summaryFields }),
    db.query('orders', { orderBy: [sortBy('createdAt')], select: summaryFields, limit: 5 }),
  ])
  const counts = Object.fromEntries(activeStatuses.map((id) => [id, 0]))
  for (const order of active) counts[order.status] += 1
  const attention = active.filter((order) => order.status === 'pending')
    .sort((first, second) => first.createdAt.localeCompare(second.createdAt)).slice(0, 5)
  return { counts, attention, recent }
}
