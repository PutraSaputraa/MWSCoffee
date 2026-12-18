import { useEffect, useRef, useState } from 'react'
import { Landmark, QrCode, Upload } from 'lucide-react'
import CopyButton from './CopyButton.jsx'
import { sameTransfer } from '../data/format.js'
import { preparePaymentQr } from '../data/media.js'
import { savePaymentQr, setPaymentQrEnabled, updateTransfer, watchPaymentQr, watchTransfer } from '../data/store.js'
import { useBlobUrl } from '../data/useBlobUrl.js'

const emptyTransfer = { bank: '', holder: '', accountNumber: '' }

function AccountForm({ transfer }) {
  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const lock = useRef(false)
  const initial = transfer ?? emptyTransfer
  const fields = draft ?? initial
  const dirty = !sameTransfer(initial, fields)

  function change(field, value) {
    setDraft((previous) => ({ ...(previous ?? initial), [field]: value }))
    setMessage('')
  }

  async function save(event) {
    event.preventDefault()
    if (lock.current) return
    const next = {
      bank: fields.bank.trim(),
      holder: fields.holder.trim(),
      accountNumber: fields.accountNumber.replace(/\s/g, ''),
    }
    setError('')
    setMessage('')
    if (next.bank.length < 2 || next.holder.length < 2 || !/^\d{5,30}$/.test(next.accountNumber)) {
      setError('Isi bank, nama pemilik, dan nomor rekening dengan 5 sampai 30 digit.')
      return
    }
    lock.current = true
    setSaving(true)
    try {
      await updateTransfer(next)
      setDraft(null)
      setMessage('Rekening transfer tersimpan.')
    } catch {
      setError('Rekening gagal disimpan. Periksa koneksi dan coba lagi.')
    } finally {
      lock.current = false
      setSaving(false)
    }
  }

  return (
    <form className="admin-surface settings-form" onSubmit={save}>
      <div className="settings-heading"><h2>Informasi rekening</h2><p>Detail yang ditampilkan pada halaman pembayaran.</p></div>
      <label className="field">Nama bank
        <input value={fields.bank} onChange={(event) => change('bank', event.target.value)} maxLength={40} required disabled={saving} />
      </label>
      <label className="field">Nama pemilik rekening
        <input value={fields.holder} onChange={(event) => change('holder', event.target.value)} maxLength={80} required disabled={saving} />
      </label>
      <label className="field">Nomor rekening
        <input value={fields.accountNumber} onChange={(event) => change('accountNumber', event.target.value)} inputMode="numeric" maxLength={35} required disabled={saving} />
      </label>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {message && <p className="notice notice-success" role="status">{message}</p>}
      <div className="settings-actions">
        <button type="submit" className="button button-primary" disabled={saving || !dirty}>{saving ? 'Menyimpan…' : 'Simpan rekening'}</button>
        {dirty && !saving && <span className="muted">Perubahan belum disimpan</span>}
      </div>
    </form>
  )
}

function PaymentQrEditor({ transfer }) {
  const [published, setPublished] = useState(undefined)
  const [draft, setDraft] = useState(null)
  const [fileError, setFileError] = useState('')
  const [notice, setNotice] = useState('')
  const [loadingError, setLoadingError] = useState('')
  const [checking, setChecking] = useState(false)
  const [saving, setSaving] = useState(false)
  const input = useRef(null)
  const fileRevision = useRef(0)
  const lock = useRef(false)
  const match = sameTransfer(published?.transfer, transfer)
  const active = published?.enabled && match
  const preview = useBlobUrl(draft?.image ?? published?.image)

  useEffect(() => {
    const stop = watchPaymentQr(setPublished, () => setLoadingError('Pengaturan QRIS gagal dimuat.'), true)
    return () => { fileRevision.current += 1; stop() }
  }, [])

  async function select(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    const revision = ++fileRevision.current
    setChecking(true)
    setNotice('')
    setFileError('')
    setDraft(null)
    try {
      const qr = await preparePaymentQr(file)
      if (fileRevision.current === revision) setDraft(qr)
    } catch (problem) {
      if (fileRevision.current === revision) setFileError(problem.message)
    } finally {
      if (fileRevision.current === revision) setChecking(false)
    }
  }

  async function update(action, success) {
    if (lock.current || !transfer) return
    lock.current = true
    setSaving(true)
    setNotice('')
    setFileError('')
    try {
      await action()
      setDraft(null)
      setNotice(success)
    } catch {
      setFileError('Pengaturan QRIS gagal disimpan. Periksa rekening aktif dan coba lagi.')
    } finally {
      lock.current = false
      setSaving(false)
    }
  }

  return (
    <section className="admin-surface settings-qr" aria-labelledby="qr-settings-title">
      <div className="settings-heading settings-qr-heading">
        <div><h2 id="qr-settings-title">QRIS checkout</h2><p>Unggah QRIS statis untuk pembeli yang ingin memindai. Nominal dimasukkan sesuai total pesanan.</p></div>
        {published !== undefined && <span className={active ? 'status-pill status-ready' : 'status-pill status-off'}>{active ? 'Tampil di checkout' : 'Nonaktif'}</span>}
      </div>
      {loadingError && <p className="notice notice-error" role="alert">{loadingError}</p>}
      {!loadingError && published === undefined && <div className="skeleton settings-skeleton" role="status" aria-label="Memuat QRIS" />}
      {published !== undefined && (
        <>
          <input ref={input} type="file" className="visually-hidden" aria-label="Gambar QRIS" tabIndex={-1}
            accept="image/jpeg,image/png,image/webp" onChange={select} disabled={!transfer || saving} />
          {preview ? (
            <div className="qr-setting-preview">
              <img src={preview} width="116" height="116" alt={active && !draft ? 'QRIS yang dipublikasikan' : 'Pratinjau QRIS'} />
              <div>
                <span className="muted">Nama merchant pada QR</span>
                <strong>{draft?.merchant ?? published?.merchant}</strong>
                {draft ? <p>Cocokkan nama merchant sebelum menampilkan QRIS.</p> : published && !match && <p>Rekening sudah berubah. Unggah QRIS untuk rekening aktif.</p>}
              </div>
            </div>
          ) : (
            <div className="qr-setting-empty"><QrCode size={25} strokeWidth={1.5} /><div><strong>QRIS belum dikonfigurasi</strong><p>Checkout menampilkan instruksi transfer bank.</p></div></div>
          )}
          {!transfer && <p className="notice">Simpan rekening transfer untuk mengatur QRIS.</p>}
          {checking && <div className="upload-progress" role="status"><progress aria-label="Memeriksa QRIS" /><span>Memeriksa kode QR…</span></div>}
          {fileError && <p className="notice notice-error" role="alert">{fileError}</p>}
          {notice && <p className="notice notice-success" role="status">{notice}</p>}
          <div className="settings-actions">
            {draft && (
              <button className="button button-primary" type="button" disabled={saving || checking || !transfer}
                onClick={() => update(() => savePaymentQr(draft, transfer), 'QRIS sudah tampil di checkout.')}>
                {saving ? 'Menyimpan…' : 'Simpan dan tampilkan'}
              </button>
            )}
            <button className="button button-outline" type="button" onClick={() => input.current?.click()} disabled={checking || saving || !transfer}>
              <Upload size={17} /> {preview ? 'Ganti gambar' : 'Unggah QRIS'}
            </button>
            {draft && <button type="button" className="text-link" disabled={saving} onClick={() => setDraft(null)}>Batal</button>}
            {!draft && published && (active || match) && (
              <button type="button" className="text-link" disabled={saving || !transfer}
                onClick={() => update(() => setPaymentQrEnabled(!active), active ? 'QRIS disembunyikan dari checkout.' : 'QRIS sudah tampil di checkout.')}>
                {active ? 'Nonaktifkan QRIS' : 'Tampilkan QRIS'}
              </button>
            )}
          </div>
          <details className="demo-disclosure">
            <summary>Lihat QR demo sebelumnya</summary>
            <div className="qr-setting-preview">
              <img src="/images/qr-pembayaran-demo.webp" width="96" height="96" alt="Kode QR demo yang membuka YouTube" />
              <p>QR demo membuka YouTube dan tersedia sebagai referensi di pengaturan.</p>
            </div>
          </details>
        </>
      )}
    </section>
  )
}

export default function AdminTransfer() {
  const [transfer, setTransfer] = useState(undefined)
  const [error, setError] = useState('')

  useEffect(() => watchTransfer(setTransfer, () => setError('Rekening belum bisa dimuat.'), true), [])

  return (
    <div className="settings-layout">
      <div className="settings-main">
        {error && <p className="notice notice-error" role="alert">{error}</p>}
        {!error && transfer === undefined && <div className="skeleton settings-skeleton" role="status" aria-label="Memuat rekening" />}
        {transfer !== undefined && <AccountForm transfer={transfer} />}
        {transfer !== undefined && <PaymentQrEditor transfer={transfer} />}
      </div>
      {transfer && (
        <aside className="admin-surface settings-current">
          <div className="settings-current-title"><Landmark size={20} strokeWidth={1.7} /><h2>Rekening aktif</h2></div>
          <p>{transfer.bank} · {transfer.holder}</p>
          <strong>{transfer.accountNumber}</strong>
          <CopyButton label="Salin nomor rekening aktif" value={transfer.accountNumber} />
        </aside>
      )}
    </div>
  )
}
