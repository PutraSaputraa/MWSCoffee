import { loadUploadImage } from './proof.js'

function scaledCanvas(image, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Peramban tidak dapat menyiapkan gambar.')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return { canvas, context }
}

function toWebp(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob?.type === 'image/webp') resolve(blob)
      else reject(new Error('Peramban belum mendukung konversi ke WebP.'))
    }, 'image/webp', quality)
  })
}

export async function prepareProductPhoto(file) {
  const image = await loadUploadImage(file)
  for (const [side, quality] of [[1000, 0.83], [800, 0.78], [640, 0.71]]) {
    const { canvas } = scaledCanvas(image, side)
    const blob = await toWebp(canvas, quality)
    if (blob.size <= 180000) return blob
  }
  throw new Error('Foto masih terlalu besar setelah dikompresi. Pilih gambar yang lebih kecil.')
}

function readFields(payload) {
  const fields = new Map()
  for (let offset = 0; offset < payload.length;) {
    const header = payload.slice(offset, offset + 4)
    if (!/^\d{4}$/.test(header)) return new Map()
    const tag = header.slice(0, 2)
    const length = Number(header.slice(2))
    const value = payload.slice(offset + 4, offset + 4 + length)
    if (!length || value.length !== length || fields.has(tag)) return new Map()
    fields.set(tag, value)
    offset += 4 + length
  }
  return fields
}

function checksum(payload) {
  let crc = 0xffff
  for (const byte of new TextEncoder().encode(payload)) {
    crc ^= byte << 8
    for (let bit = 0; bit < 8; bit += 1) {
      crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

function merchantFromQris(payload) {
  const fields = readFields(payload)
  const merchant = fields.get('59')?.trim()
  const account = [...fields].some(([tag, value]) => Number(tag) >= 26 && Number(tag) <= 51
    && Boolean(readFields(value).get('00')))
  const method = fields.get('01')
  if (fields.get('00') !== '01' || fields.get('53') !== '360' || fields.get('58') !== 'ID'
    || fields.has('54') || (method && method !== '11') || !account || !merchant || merchant.length > 40
    || !/6304[\dA-F]{4}$/i.test(payload) || checksum(payload.slice(0, -4)) !== payload.slice(-4).toUpperCase()) {
    throw new Error('Gunakan QRIS statis dari penyedia pembayaran. Kode dengan tautan web atau nominal tetap tidak bisa dipasang.')
  }
  return merchant
}

function cropQr(canvas, location) {
  const { topLeftCorner, topRightCorner, bottomLeftCorner, bottomRightCorner } = location
  const corners = [topLeftCorner, topRightCorner, bottomLeftCorner, bottomRightCorner]
  const left = Math.max(0, Math.floor(Math.min(...corners.map(({ x }) => x))))
  const top = Math.max(0, Math.floor(Math.min(...corners.map(({ y }) => y))))
  const width = Math.min(canvas.width, Math.ceil(Math.max(...corners.map(({ x }) => x)))) - left
  const height = Math.min(canvas.height, Math.ceil(Math.max(...corners.map(({ y }) => y)))) - top
  const output = document.createElement('canvas')
  output.width = 480
  output.height = 480
  const context = output.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Peramban tidak dapat menyiapkan QRIS.')
  const scale = 400 / Math.max(width, height)
  context.fillStyle = '#fff'
  context.fillRect(0, 0, 480, 480)
  context.imageSmoothingEnabled = false
  context.drawImage(canvas, left, top, width, height, (480 - width * scale) / 2, (480 - height * scale) / 2, width * scale, height * scale)
  return output
}

export async function preparePaymentQr(file) {
  const image = await loadUploadImage(file)
  const { default: decode } = await import('jsqr')
  const { canvas, context } = scaledCanvas(image, 1300)
  const result = decode(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)
  if (!result) throw new Error('QR tidak terbaca. Pilih gambar yang tajam dan menampilkan seluruh kode.')
  const merchant = merchantFromQris(result.data)
  const blob = await toWebp(cropQr(canvas, result.location), 0.96)
  const check = scaledCanvas(await loadUploadImage(blob), 480)
  if (blob.size > 180000 || decode(check.context.getImageData(0, 0, 480, 480).data, 480, 480)?.data !== result.data) {
    throw new Error('QRIS kurang tajam setelah diproses. Coba unggah file asli dari penyedia pembayaran.')
  }
  return { image: blob, merchant }
}
