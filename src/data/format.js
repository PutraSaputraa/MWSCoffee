export const MAX_LINES = 8
export const MAX_QUANTITY = 20

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' })

export const statusLabels = {
  pending: 'Menunggu verifikasi',
  preparing: 'Sedang diracik',
  ready: 'Siap diambil',
  completed: 'Sudah diambil',
  rejected: 'Bukti ditolak',
  cancelled: 'Dibatalkan',
}

export const statusMessages = {
  pending: 'Tim kami akan mencocokkan bukti transfer dengan dana yang masuk.',
  preparing: 'Pembayaran sudah diverifikasi. Kami sedang menyiapkan pesananmu.',
  ready: 'Tunjukkan nota atau sebutkan nomor HP yang tercantum saat mengambil pesanan.',
  completed: 'Pesananmu sudah diserahkan. Terima kasih sudah mampir!',
  rejected: 'Bukti transfer belum bisa diverifikasi oleh tim kami.',
  cancelled: 'Pesanan ini sudah dibatalkan oleh tim MWS Coffee.',
}

export const activeStatuses = ['pending', 'preparing', 'ready']
export const verifiedStatuses = ['preparing', 'ready', 'completed']
export const nextStatuses = {
  pending: ['preparing', 'rejected', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['completed', 'cancelled'],
}

export const paymentLabels = {
  pending: 'Menunggu verifikasi',
  verified: 'Pembayaran terverifikasi',
  rejected: 'Bukti ditolak',
  cancelled: 'Dibatalkan',
}

export function paymentState(order) {
  if (order.paymentStatus in paymentLabels) return order.paymentStatus
  return verifiedStatuses.includes(order.status) ? 'verified' : order.status
}

export function statusHistory(order) {
  const known = { pending: order.createdAt, ...order.timeline }
  if (!(order.status in known) && order.updatedAt) known[order.status] = order.updatedAt
  return Object.entries(known).filter(([status, at]) => status in statusLabels && at)
    .sort((first, second) => new Date(first[1]?.toDate?.() ?? first[1]) - new Date(second[1]?.toDate?.() ?? second[1]))
}

export const orderTotal = (items) => items.reduce((total, item) => total + item.unitPrice * item.quantity, 0)
export const formatMoney = (value) => rupiah.format(value)
export function formatDate(value) {
  const date = value?.toDate ? value.toDate() : new Date(value ?? NaN)
  return Number.isNaN(date.getTime()) ? '–' : dateTime.format(date)
}
export const orderCode = (id) => `MWS-${id.slice(-10).toUpperCase()}`

export function sameTransfer(first, second) {
  return Boolean(first && second && first.bank === second.bank && first.holder === second.holder
    && first.accountNumber === second.accountNumber)
}

export function nationalPhone(value) {
  const digits = value.replace(/\D/g, '')
  return digits.startsWith('62') ? `0${digits.slice(2)}` : digits
}

export function validPhone(value) {
  return /^08[1-9]\d{7,10}$/.test(value)
}

export function matchesPickup(order, value) {
  const code = value.trim().toUpperCase()
  return code === orderCode(order.id) || code === orderCode(order.id).slice(4)
    || nationalPhone(value) === order.phone
}
