export const MAX_LINES = 8
export const MAX_QUANTITY = 20

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })

export const statusLabels = {
  pending: 'Menunggu verifikasi',
  preparing: 'Sedang diracik',
  ready: 'Siap diambil',
  completed: 'Sudah diambil',
  rejected: 'Bukti ditolak',
}

export const statusMessages = {
  pending: 'Tim kami akan mencocokkan bukti transfer dengan dana yang masuk.',
  preparing: 'Pembayaran sudah diverifikasi. Kami sedang menyiapkan pesananmu.',
  ready: 'Tunjukkan nota atau sebutkan nomor HP yang tercantum saat mengambil pesanan.',
  completed: 'Pesananmu sudah diserahkan. Terima kasih sudah mampir!',
  rejected: 'Bukti transfer belum bisa diverifikasi oleh tim kami.',
}

export const orderTotal = (items) => items.reduce((total, item) => total + item.unitPrice * item.quantity, 0)
export const formatMoney = (value) => rupiah.format(value)
export const formatDate = (value) => dateTime.format(value?.toDate ? value.toDate() : new Date(value))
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

export function readLocal(key, fallback) {
  try {
    return JSON.parse(window.localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}

export function writeLocal(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // The store still works in memory when browser storage is unavailable.
  }
}
