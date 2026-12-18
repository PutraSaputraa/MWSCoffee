const MAX_SOURCE_SIZE = 12 * 1024 * 1024
const TARGET_SIZE = 500000
const formats = ['image/jpeg', 'image/png', 'image/webp']

export function loadUploadImage(file) {
  if (!formats.includes(file.type)) throw new Error('Pilih gambar JPG, PNG, atau WebP.')
  if (file.size > MAX_SOURCE_SIZE) throw new Error('Ukuran gambar maksimal 12 MB.')

  return new Promise((resolve, reject) => {
    const href = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(href)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(href)
      reject(new Error('Gambar tidak bisa dibaca. Coba pilih file lain.'))
    }
    image.src = href
  })
}

export async function prepareProof(file) {
  const image = await loadUploadImage(file)
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Peramban tidak dapat menyiapkan gambar.')

  for (const [maxSide, quality] of [[2048, 0.88], [1800, 0.75], [1440, 0.7], [1100, 0.65]]) {
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight))
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (blob?.type === 'image/jpeg' && blob.size <= TARGET_SIZE) return blob
  }

  throw new Error('Bukti transfer terlalu besar. Potong bagian kosong gambar dan coba lagi.')
}
