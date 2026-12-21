export const dayLength = 86400000
const jakartaOffset = 7 * 3600000
const monthDay = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' })
const longDay = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' })

export const periods = [
  ['today', 'Hari ini'], ['yesterday', 'Kemarin'], ['last7', '7 hari terakhir'], ['last30', '30 hari terakhir'],
  ['month', 'Bulan ini'], ['lastMonth', 'Bulan lalu'], ['year', 'Tahun ini'], ['custom', 'Pilih rentang'],
]

export function jakartaDay(instant = Date.now()) {
  return new Date(new Date(instant).getTime() + jakartaOffset).toISOString().slice(0, 10)
}

export function jakartaHour(instant) {
  return new Date(new Date(instant).getTime() + jakartaOffset).getUTCHours()
}

export function startDay(input) {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(input ?? '')) return undefined
  const start = Date.parse(`${input}T00:00:00+07:00`)
  return Number.isFinite(start) && jakartaDay(start) === input ? start : undefined
}

export function periodRange(kind, from, to, now = Date.now()) {
  const today = jakartaDay(now)
  const start = startDay(today)
  const tomorrow = start + dayLength
  const month = startDay(today.slice(0, 7) + '-01')
  const [year, number] = today.slice(0, 7).split('-').map(Number)
  const lastMonth = startDay(`${number === 1 ? year - 1 : year}-${String(number === 1 ? 12 : number - 1).padStart(2, '0')}-01`)
  const ranges = {
    today: [start, tomorrow],
    yesterday: [start - dayLength, start],
    last7: [start - 6 * dayLength, tomorrow],
    last30: [start - 29 * dayLength, tomorrow],
    month: [month, tomorrow],
    lastMonth: [lastMonth, month],
    year: [startDay(`${year}-01-01`), tomorrow],
    custom: [startDay(from), (startDay(to) ?? NaN) + dayLength],
  }
  const bounds = ranges[kind]
  if (!bounds || !Number.isFinite(bounds[0]) || !Number.isFinite(bounds[1])
    || bounds[1] <= bounds[0] || bounds[1] > tomorrow || bounds[1] - bounds[0] > 5 * 366 * dayLength) return null
  return { from: bounds[0], to: bounds[1], previous: 2 * bounds[0] - bounds[1] }
}

export function rangeLabel(from, to) {
  const format = jakartaDay(from).slice(0, 4) === jakartaDay(to - 1).slice(0, 4) ? monthDay : longDay
  const first = format.format(from)
  const last = format.format(to - 1)
  return first === last ? first : `${first} – ${last}`
}
