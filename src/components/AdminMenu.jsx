import { useEffect, useRef, useState } from 'react'
import { Coffee, ImagePlus, Pencil, Plus } from 'lucide-react'
import Dialog from './Dialog.jsx'
import ProductImage from './ProductImage.jsx'
import { categories, categoryLabel, productImages, productPhoto } from '../data/catalog.js'
import { formatMoney } from '../data/format.js'
import { prepareProductPhoto } from '../data/media.js'
import { saveProduct, seedSampleProducts, setProductActive, watchProducts } from '../data/store.js'
import { useBlobUrl } from '../data/useBlobUrl.js'

const priceInput = new Intl.NumberFormat('id-ID')

function isHttps(value) {
  try { return new URL(value).protocol === 'https:' } catch { return false }
}

function ProductEditor({ product, position, onClose, onSaved }) {
  const [imageOption, setImageOption] = useState(() => {
    if (product?.image.startsWith('https://')) return 'url'
    if (product?.image.startsWith('upload:')) return 'device'
    return product?.image ?? ''
  })
  const [imageLink, setImageLink] = useState(product?.image.startsWith('https://') ? product.image : '')
  const [photo, setPhoto] = useState(null)
  const [price, setPrice] = useState(product?.price ? String(product.price) : '')
  const [preparing, setPreparing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const fileInput = useRef(null)
  const revision = useRef(0)
  const lock = useRef(false)
  const preview = useBlobUrl(photo?.image)
  const existingUpload = product?.image.startsWith('upload:')

  useEffect(() => () => { revision.current += 1 }, [])

  function chooseMode(option) {
    revision.current += 1
    setPreparing(false)
    setError('')
    setImageOption(option)
  }

  async function upload(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    const version = ++revision.current
    setPreparing(true)
    setError('')
    try {
      const image = await prepareProductPhoto(file)
      if (version === revision.current) setPhoto({ image, name: file.name })
    } catch (problem) {
      if (version === revision.current) setError(problem.message)
    } finally {
      if (version === revision.current) setPreparing(false)
    }
  }

  async function save(event) {
    event.preventDefault()
    if (lock.current || preparing) return
    const data = new FormData(event.currentTarget)
    const image = imageOption === 'url' ? imageLink.trim() : imageOption === 'device' ? (existingUpload ? product.image : '') : imageOption
    const value = {
      name: data.get('name').trim(),
      description: data.get('description').trim(),
      category: data.get('category'),
      price: Number(price),
      image,
      active: data.has('active'),
      position: Number(data.get('position')),
    }
    setError('')
    if (value.name.length < 2 || value.description.length < 2) {
      setError('Isi nama dan deskripsi dengan minimal dua karakter.')
      return
    }
    if (value.price < 1000 || value.price > 10000000) {
      setError('Harga harus di antara Rp1.000 dan Rp10.000.000.')
      return
    }
    if (imageOption === 'url' && !isHttps(image)) {
      setError('Masukkan URL foto yang diawali https://.')
      return
    }
    if (imageOption === 'device' && !photo && !existingUpload) {
      setError('Pilih file foto sebelum menyimpan menu.')
      return
    }
    lock.current = true
    setSaving(true)
    try {
      await saveProduct(value, product, imageOption === 'device' ? photo?.image : null)
      onSaved(product ? 'Perubahan menu tersimpan.' : 'Menu baru ditambahkan.')
    } catch {
      setError('Menu gagal disimpan. Periksa isian dan koneksi lalu coba lagi.')
    } finally {
      lock.current = false
      setSaving(false)
    }
  }

  const presetPreview = productPhoto({ image: imageOption, category: product?.category ?? 'coffee' })

  return (
    <Dialog title={product ? 'Ubah menu' : 'Tambah menu'} onClose={onClose} busy={saving} className="product-dialog">
      <form className="dialog-form" onSubmit={save}>
        <div className="dialog-body form-stack">
          <fieldset className="editor-section">
            <legend>Informasi produk</legend>
            <label className="field">Nama menu
              <input name="name" defaultValue={product?.name} required minLength={2} maxLength={65} disabled={saving} />
            </label>
            <label className="field">Deskripsi
              <textarea name="description" defaultValue={product?.description} required minLength={2} maxLength={200} rows={2} disabled={saving} />
            </label>
            <div className="field-row">
              <div className="field">
                <label htmlFor="product-category">Kategori</label>
                <select id="product-category" name="category" defaultValue={product?.category ?? 'coffee'} disabled={saving}>
                  {categories.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                </select>
              </div>
              <label className="field">Harga (Rp)
                <input name="price" inputMode="numeric" value={price ? priceInput.format(Number(price)) : ''} maxLength={10}
                  onChange={(event) => setPrice(event.target.value.replace(/\D/g, '').slice(0, 8))} required disabled={saving} />
              </label>
            </div>
          </fieldset>
          <fieldset className="editor-section">
            <legend>Foto produk</legend>
            <div className="photo-editor">
              <div className="photo-editor-preview">
                {imageOption === 'device' ? (
                  preview ? <img src={preview} alt="Pratinjau foto produk" /> : existingUpload
                    ? <ProductImage product={product} alt="Foto produk saat ini" loading="eager" />
                    : <ImagePlus size={26} strokeWidth={1.5} aria-hidden="true" />
                ) : imageOption === 'url' ? (
                  isHttps(imageLink.trim()) ? <img src={imageLink.trim()} alt="Pratinjau foto produk" referrerPolicy="no-referrer" /> : <ImagePlus size={26} strokeWidth={1.5} aria-hidden="true" />
                ) : <img src={presetPreview} alt="Pratinjau foto bawaan" />}
              </div>
              <div className="photo-editor-fields">
                <div className="field">
                  <label htmlFor="product-image-source">Sumber foto</label>
                  <select id="product-image-source" value={imageOption} onChange={(event) => chooseMode(event.target.value)} disabled={saving}>
                    <option value="">Foto bawaan</option>
                    {productImages.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                    <option value="device">Unggah foto dari perangkat</option>
                    <option value="url">URL foto sendiri</option>
                  </select>
                </div>
                {imageOption === 'url' && <label className="field">URL foto
                  <input type="url" value={imageLink} onChange={(event) => setImageLink(event.target.value)} placeholder="https://…" maxLength={1000} required disabled={saving} />
                </label>}
                {imageOption === 'device' && (
                  <>
                    <input type="file" ref={fileInput} className="visually-hidden" tabIndex={-1} aria-label="Berkas foto produk"
                      accept="image/jpeg,image/png,image/webp" onChange={upload} disabled={saving} />
                    <button type="button" className="button button-outline button-small" disabled={saving || preparing} onClick={() => fileInput.current?.click()}>
                      <ImagePlus size={17} /> {preparing ? 'Menyiapkan foto…' : 'Pilih foto'}
                    </button>
                    <small className="muted">{photo?.name ?? 'JPG, PNG, atau WebP · maks. 12 MB'}</small>
                  </>
                )}
              </div>
            </div>
          </fieldset>
          <fieldset className="editor-section">
            <legend>Ketersediaan</legend>
            <label className="field">Urutan tampil
              <input name="position" type="number" min={0} max={10000} step={1} defaultValue={product?.position ?? position} required disabled={saving} />
              <small>Angka terkecil tampil lebih dulu.</small>
            </label>
            <label className="checkbox-label"><input type="checkbox" name="active" defaultChecked={product?.active ?? true} disabled={saving} /> Tersedia untuk dipesan</label>
          </fieldset>
          {error && <p className="notice notice-error" role="alert">{error}</p>}
        </div>
        <div className="dialog-footer editor-actions">
          <button type="button" className="button button-outline" onClick={onClose} disabled={saving}>Batal</button>
          <button type="submit" className="button button-primary" disabled={saving || preparing}>{saving ? 'Menyimpan…' : 'Simpan menu'}</button>
        </div>
      </form>
    </Dialog>
  )
}

export default function AdminMenu() {
  const [products, setProducts] = useState(null)
  const [editor, setEditor] = useState(undefined)
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const lock = useRef(false)

  useEffect(() => watchProducts(setProducts, () => setError('Katalog belum bisa dimuat.'), true), [])

  async function mutate(id, action, success) {
    if (lock.current) return
    lock.current = true
    setBusy(id)
    setError('')
    setFeedback('')
    try {
      await action()
      setFeedback(success)
    } catch {
      setError('Perubahan menu gagal disimpan. Coba lagi.')
    } finally {
      lock.current = false
      setBusy(null)
    }
  }

  const nextPosition = Math.min(10000, Math.max(0, ...(products ?? []).map(({ position }) => position)) + 10)

  return (
    <section className="admin-surface admin-panel" aria-labelledby="admin-menu-title">
      <div className="panel-heading">
        <div><h2 id="admin-menu-title">Daftar menu</h2>{products && <p>{products.length} produk · {products.filter(({ active }) => active).length} tersedia</p>}</div>
        <button className="button button-primary" type="button" onClick={() => setEditor(null)}><Plus size={17} /> Tambah menu</button>
      </div>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {feedback && <p className="notice notice-success" role="status">{feedback}</p>}
      {!products && !error && <div className="table-skeleton" role="status" aria-label="Memuat menu"><div className="skeleton" /><div className="skeleton" /></div>}
      {products?.length === 0 && (
        <div className="empty-panel">
          <Coffee size={27} strokeWidth={1.5} /><h3>Belum ada menu</h3>
          {import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === 'true' && (
            <button type="button" className="button button-outline" onClick={() => mutate('samples', seedSampleProducts, 'Menu contoh ditambahkan.')} disabled={busy !== null}>
              Tambahkan 4 menu contoh
            </button>
          )}
        </div>
      )}
      {products?.length > 0 && (
        <table className="admin-table products-table">
          <thead><tr><th scope="col">Produk</th><th scope="col">Kategori</th><th scope="col">Harga</th><th scope="col">Ketersediaan</th><th scope="col"><span className="visually-hidden">Aksi</span></th></tr></thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.id}>
                <td className="admin-product-name"><div><ProductImage product={product} alt="" width="52" height="55" /><strong>{product.name}</strong></div></td>
                <td className="admin-product-category">{categoryLabel(product.category)}</td>
                <td className="admin-product-price">{formatMoney(product.price)}</td>
                <td className="admin-product-status"><span className={product.active ? 'status-pill status-ready' : 'status-pill status-off'}>{product.active ? 'Tersedia' : 'Nonaktif'}</span></td>
                <td className="admin-product-actions">
                  <div>
                    <button type="button" className="button button-outline button-small" onClick={() => setEditor(product)} aria-label={`Ubah ${product.name}`}><Pencil size={15} /> Ubah</button>
                    <button type="button" className="button button-outline button-small" disabled={busy !== null}
                      aria-label={`${product.active ? 'Nonaktifkan' : 'Aktifkan'} ${product.name}`}
                      onClick={() => mutate(product.id, () => setProductActive(product.id, !product.active), 'Ketersediaan menu diperbarui.')}>
                      {busy === product.id ? 'Menyimpan…' : product.active ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {editor !== undefined && <ProductEditor product={editor} position={nextPosition} onClose={() => setEditor(undefined)} onSaved={(message) => {
        setEditor(undefined)
        setFeedback(message)
      }} />}
    </section>
  )
}
