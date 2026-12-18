import { useEffect, useState } from 'react'
import { Coffee, Pencil, Plus } from 'lucide-react'
import Dialog from './Dialog.jsx'
import { categories, categoryLabel, productImages, productPhoto } from '../data/catalog.js'
import { formatMoney } from '../data/format.js'
import { saveProduct, seedSampleProducts, setProductActive, watchProducts } from '../data/store.js'

function ProductEditor({ product, position, onClose }) {
  const [imageOption, setImageOption] = useState(product?.image.startsWith('https://') ? 'url' : product?.image ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function save(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const value = {
      name: data.get('name').trim(),
      description: data.get('description').trim(),
      category: data.get('category'),
      price: Number(data.get('price')),
      image: imageOption === 'url' ? data.get('image').trim() : imageOption,
      active: data.has('active'),
      position: Number(data.get('position')),
    }
    setError('')
    if (value.name.length < 2 || value.description.length < 2 || (imageOption === 'url' && !value.image.startsWith('https://'))) {
      setError('Isi nama dan deskripsi. Untuk foto dari URL, gunakan alamat https://.')
      return
    }
    setSaving(true)
    try {
      await saveProduct(value, product)
      onClose()
    } catch {
      setError('Menu gagal disimpan. Periksa isian dan koneksi lalu coba lagi.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog title={product ? 'Ubah menu' : 'Tambah menu'} onClose={onClose} busy={saving}>
      <form className="checkout-form" onSubmit={save}>
        <div className="dialog-body form-stack">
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
              <input name="price" type="number" min={1000} max={10000000} step={1} defaultValue={product?.price} required disabled={saving} />
            </label>
          </div>
          <div className="field">
            <label htmlFor="product-image">Foto</label>
            <select id="product-image" value={imageOption} onChange={(event) => setImageOption(event.target.value)} disabled={saving}>
              <option value="">Foto bawaan</option>
              {productImages.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              <option value="url">URL foto sendiri</option>
            </select>
          </div>
          {imageOption === 'url' && (
            <label className="field">URL foto
              <input type="url" name="image" placeholder="https://…" defaultValue={product?.image.startsWith('https://') ? product.image : ''} maxLength={1000} required disabled={saving} />
            </label>
          )}
          <label className="field">Urutan tampil
            <input name="position" type="number" min={0} max={10000} step={1} defaultValue={product?.position ?? position} required disabled={saving} />
            <small>Angka terkecil tampil lebih dulu.</small>
          </label>
          <label className="checkbox-label"><input type="checkbox" name="active" defaultChecked={product?.active ?? true} disabled={saving} /> Tersedia untuk dipesan</label>
          {error && <p className="notice notice-error" role="alert">{error}</p>}
        </div>
        <div className="dialog-footer">
          <button type="submit" className="button button-primary full" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan menu'}</button>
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

  useEffect(() => watchProducts(setProducts, () => setError('Katalog belum bisa dimuat.'), true), [])

  async function toggle(product) {
    setBusy(product.id)
    setError('')
    try {
      await setProductActive(product.id, !product.active)
    } catch {
      setError('Ketersediaan menu gagal diubah. Coba lagi.')
    } finally {
      setBusy(null)
    }
  }

  async function addSamples() {
    setBusy('samples')
    setError('')
    try {
      await seedSampleProducts()
    } catch {
      setError('Menu contoh gagal ditambahkan. Coba lagi.')
    } finally {
      setBusy(null)
    }
  }

  const nextPosition = Math.min(10000, Math.max(0, ...(products ?? []).map(({ position }) => position)) + 10)

  return (
    <section className="admin-panel" aria-labelledby="admin-menu-title">
      <div className="panel-heading">
        <div><h2 id="admin-menu-title">Daftar menu</h2><p>Nonaktifkan menu yang habis atau sedang tidak dijual.</p></div>
        <button className="button button-primary button-small" type="button" onClick={() => setEditor(null)}><Plus size={17} /> Tambah menu</button>
      </div>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {!products && !error && <p className="panel-status" role="status">Memuat menu…</p>}
      {products?.length === 0 && (
        <div className="empty-panel"><span className="empty-icon"><Coffee size={24} /></span><h3>Belum ada menu</h3>
          <button type="button" className="button button-outline" onClick={addSamples} disabled={busy === 'samples'}>Tambahkan 4 menu contoh</button>
        </div>
      )}
      {products?.length > 0 && (
        <ul className="admin-products">
          {products.map((product) => (
            <li className="admin-product" key={product.id}>
              <img src={productPhoto(product)} width="65" height="62" alt="" loading="lazy" />
              <div className="admin-product-description"><strong>{product.name}</strong><span>{categoryLabel(product.category)} · {formatMoney(product.price)}</span></div>
              <span className={product.active ? 'status-pill status-ready' : 'status-pill status-off'}>{product.active ? 'Tersedia' : 'Nonaktif'}</span>
              <div className="admin-product-actions">
                <button className="button button-outline button-small" type="button" onClick={() => setEditor(product)} aria-label={`Ubah ${product.name}`}><Pencil size={15} /> <span>Ubah</span></button>
                <button className="button button-outline button-small" type="button" onClick={() => toggle(product)} disabled={busy !== null} aria-label={`${product.active ? 'Nonaktifkan' : 'Aktifkan'} ${product.name}`}>
                  {busy === product.id ? 'Menyimpan…' : product.active ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editor !== undefined && <ProductEditor product={editor} position={nextPosition} onClose={() => setEditor(undefined)} />}
    </section>
  )
}
