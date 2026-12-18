import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, FileImage, LockKeyhole, ShoppingBag, Upload, X } from 'lucide-react'
import CopyButton from '../components/CopyButton.jsx'
import { useOrdering } from '../components/OrderingLayout.jsx'
import PageHeader from '../components/PageHeader.jsx'
import ProductImage from '../components/ProductImage.jsx'
import { formatMoney, nationalPhone, orderTotal, sameTransfer, validPhone } from '../data/format.js'
import { prepareProof } from '../data/proof.js'
import { createOrderId, submitOrder, watchPaymentQr } from '../data/store.js'
import { useBlobUrl } from '../data/useBlobUrl.js'

function checkoutLines(items) {
  return items.map(({ id, name, quantity, unitPrice }) => ({ productId: id, name, quantity, unitPrice }))
    .sort((first, second) => first.productId.localeCompare(second.productId))
}

function OrderSummary({ lines, items, total, button }) {
  return (
    <aside className="order-summary flow-panel" aria-labelledby="summary-title">
      <h2 id="summary-title">Ringkasan pesanan</h2>
      <ul className="summary-items">
        {lines.map((line) => {
          const product = items.find(({ id }) => id === line.productId)
          return (
            <li key={line.productId}>
              {product && <ProductImage product={product} width="46" height="48" alt="" />}
              <div><strong>{line.name}</strong><span>{line.quantity} × {formatMoney(line.unitPrice)}</span></div>
              <strong>{formatMoney(line.quantity * line.unitPrice)}</strong>
            </li>
          )
        })}
      </ul>
      <div className="total-line"><span>Total transfer</span><strong>{formatMoney(total)}</strong></div>
      <div className="checkout-desktop-action">{button}</div>
      <p className="summary-note"><ShoppingBag size={16} /> Diambil di MWS Coffee</p>
    </aside>
  )
}

function PaymentDetails({ transfer, qr, total, changed }) {
  const url = useBlobUrl(changed ? null : qr?.image)
  if (changed) {
    return (
      <section className="flow-panel payment-panel" aria-labelledby="payment-title">
        <h2 id="payment-title">Pembayaran</h2>
        <p className="notice" role="alert">Menu atau instruksi pembayaran berubah. Jika sudah membayar, tunjukkan bukti ke staf kafe. Jika belum, buka kembali keranjang untuk memperbarui pesanan.</p>
        <Link className="text-link" to="/#menu"><ArrowLeft size={16} /> Periksa keranjang</Link>
      </section>
    )
  }
  return (
    <section className="flow-panel payment-panel" aria-labelledby="payment-title">
      <h2 id="payment-title">Pembayaran</h2>
      <p>Transfer sesuai total pesanan, lalu unggah buktinya.</p>
      <div className="payment-method">
        <div>
          <span>Transfer bank</span>
          <strong>{transfer.bank}</strong>
        </div>
        <div>
          <span>Pemilik rekening</span>
          <strong>{transfer.holder}</strong>
        </div>
        <div className="payment-copy">
          <div><span>Nomor rekening</span><strong>{transfer.accountNumber}</strong></div>
          <CopyButton label="Salin nomor rekening" value={transfer.accountNumber} />
        </div>
        <div className="payment-copy payment-amount">
          <div><span>Total yang harus ditransfer</span><strong>{formatMoney(total)}</strong></div>
          <CopyButton label="Salin jumlah transfer" value={total} />
        </div>
      </div>
      {url && (
        <div className="checkout-qr">
          <img src={url} width="148" height="148" alt={`QRIS statis ${qr.merchant}`} />
          <div><strong>Bayar via QRIS</strong><span>{qr.merchant}</span><p>Masukkan nominal {formatMoney(total)} di aplikasi pembayaranmu.</p></div>
        </div>
      )}
    </section>
  )
}

function ProofUpload({ file, preparing, busy, onSelect, onRemove, error, inputRef }) {
  const [dragging, setDragging] = useState(false)
  const url = useBlobUrl(file?.image)

  return (
    <section className="flow-panel proof-panel" aria-labelledby="payment-proof-title">
      <h2 id="payment-proof-title">Bukti transfer</h2>
      <p>Tim kafe akan mencocokkan bukti dengan dana yang masuk.</p>
      <input
        className="visually-hidden"
        type="file"
        ref={inputRef}
        id="proof-file"
        aria-label="Berkas bukti transfer"
        aria-describedby={error ? 'proof-error' : file ? undefined : 'proof-formats'}
        accept="image/jpeg,image/png,image/webp"
        tabIndex={-1}
        disabled={busy}
        onChange={(event) => {
          const selected = event.target.files[0]
          event.target.value = ''
          if (selected) void onSelect(selected)
        }}
      />
      {file && url ? (
        <div className="upload-preview">
          <a href={url} target="_blank" rel="noreferrer" aria-label="Lihat pratinjau bukti transfer">
            <img src={url} alt="Pratinjau bukti transfer" width="76" height="82" />
          </a>
          <div>
            <strong title={file.name}>{file.name}</strong>
            <button type="button" className="text-link" disabled={busy} onClick={() => inputRef.current?.click()}>Ganti gambar</button>
          </div>
          <button type="button" className="icon-button plain" aria-label="Hapus bukti transfer" onClick={onRemove} disabled={busy}><X size={19} /></button>
        </div>
      ) : (
        <button
          className={dragging ? 'upload-drop is-dragging' : 'upload-drop'}
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy || preparing}
          onDragOver={(event) => { event.preventDefault(); if (!busy) setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            const dropped = event.dataTransfer.files[0]
            if (dropped && !busy) void onSelect(dropped)
          }}
        >
          {preparing ? <FileImage size={23} /> : <Upload size={23} strokeWidth={1.65} />}
          <span><strong>{preparing ? 'Menyiapkan gambar…' : 'Pilih bukti transfer'}</strong><small id="proof-formats">JPG, PNG, atau WebP · maks. 12 MB</small></span>
        </button>
      )}
      {preparing && <progress aria-label="Menyiapkan gambar bukti transfer" />}
      {error && <p id="proof-error" className="field-error" role="alert">{error}</p>}
    </section>
  )
}

export default function Checkout() {
  const { products, items, transfer: settings, catalogError, completeOrder } = useOrdering()
  const [configuredQr, setConfiguredQr] = useState(undefined)
  const [payment, setPayment] = useState(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [file, setFile] = useState(null)
  const [errors, setErrors] = useState({})
  const [preparing, setPreparing] = useState(false)
  const [busy, setBusy] = useState(false)
  const orderId = useRef(null)
  const submitLock = useRef(false)
  const fileVersion = useRef(0)
  const titleRef = useRef(null)
  const fileRef = useRef(null)
  const contactName = useRef(null)
  const contactPhone = useRef(null)
  const formMessage = useRef(null)

  const availableQr = configuredQr?.enabled && sameTransfer(configuredQr.transfer, settings.value) ? configuredQr : null
  const loading = !catalogError && (!products || settings.value === undefined || configuredQr === undefined)

  useEffect(() => {
    document.title = 'Pembayaran | MWS Coffee'
    window.scrollTo(0, 0)
    titleRef.current?.focus({ preventScroll: true })
    const stop = watchPaymentQr(setConfiguredQr, () => setConfiguredQr(null))
    return () => { fileVersion.current += 1; stop() }
  }, [])

  useEffect(() => {
    if (!payment && items.length && settings.value && configuredQr !== undefined) {
      setPayment({ items: checkoutLines(items), transfer: settings.value, qr: availableQr })
    }
  }, [payment, items, settings.value, configuredQr, availableQr])

  const termsChanged = payment && (!sameTransfer(payment.transfer, settings.value)
    || payment.qr?.revision !== availableQr?.revision
    || JSON.stringify(payment.items) !== JSON.stringify(checkoutLines(items)))
  const total = orderTotal(payment?.items ?? [])
  const nameError = errors.name && name.trim().length < 2
  const phoneError = errors.phone && !validPhone(nationalPhone(phone))

  async function selectFile(selected) {
    const revision = ++fileVersion.current
    setFile(null)
    setPreparing(true)
    setErrors((current) => ({ ...current, proof: '' }))
    try {
      const image = await prepareProof(selected)
      if (fileVersion.current === revision) setFile({ name: selected.name, image })
    } catch (problem) {
      if (fileVersion.current === revision) setErrors((current) => ({ ...current, proof: problem.message }))
    } finally {
      if (fileVersion.current === revision) setPreparing(false)
    }
  }

  function clearFile() {
    fileVersion.current += 1
    setPreparing(false)
    setFile(null)
  }

  async function send(event) {
    event.preventDefault()
    if (submitLock.current || !payment || termsChanged || catalogError || preparing) return
    const normalized = nationalPhone(phone)
    const invalid = {}
    if (!navigator.onLine) invalid.submit = 'Sambungkan perangkat ke internet sebelum mengirim pesanan.'
    if (name.trim().length < 2) invalid.name = 'Masukkan nama pemesan minimal dua karakter.'
    if (!validPhone(normalized)) invalid.phone = 'Masukkan nomor HP Indonesia, diawali 08 atau +62.'
    if (!file) invalid.proof = 'Unggah bukti transfer untuk melanjutkan.'
    setErrors(invalid)
    if (Object.keys(invalid).length) {
      if (invalid.name) contactName.current?.focus()
      else if (invalid.phone) contactPhone.current?.focus()
      else if (invalid.proof) fileRef.current?.parentElement.querySelector('.upload-drop')?.focus()
      else formMessage.current?.scrollIntoView({ block: 'nearest' })
      return
    }

    submitLock.current = true
    setBusy(true)
    try {
      orderId.current ??= createOrderId()
      const order = await submitOrder({
        id: orderId.current, customerName: name.trim(), phone: normalized, items: payment.items,
        transfer: payment.transfer, proof: file.image,
      })
      completeOrder(order)
    } catch (problem) {
      setErrors({ submit: problem.code === 'permission-denied'
        ? 'Menu, harga, atau pembayaran mungkin baru berubah. Periksa kembali sebelum mengirim.'
        : 'Pesanan belum berhasil dikirim. Periksa koneksi dan coba lagi.' })
      formMessage.current?.scrollIntoView({ block: 'nearest' })
    } finally {
      submitLock.current = false
      setBusy(false)
    }
  }

  const submit = (
    <button type="submit" className="button button-primary full" disabled={busy || preparing || Boolean(termsChanged) || catalogError}>
      {busy ? 'Mengirim bukti dan pesanan…' : 'Kirim pesanan'} {!busy && <ArrowRight size={18} />}
    </button>
  )

  return (
    <>
      <PageHeader to="/#menu" label="Kembali ke menu" />
      <main className="shell checkout-page">
        <header className="flow-heading"><h1 ref={titleRef} tabIndex={-1}>Pembayaran</h1></header>
        {!payment && loading && <div className="flow-loading" role="status" aria-label="Memuat pembayaran"><div className="skeleton" /><div className="skeleton" /></div>}
        {!payment && !loading && (
          <div className="empty-panel flow-empty">
            <ShoppingBag size={28} strokeWidth={1.4} />
            <h2>{catalogError || settings.error ? 'Pembayaran belum bisa dimuat' : !items.length ? 'Keranjang kosong' : 'Rekening pembayaran belum tersedia'}</h2>
            <p>{catalogError || settings.error ? 'Periksa koneksi atau coba lagi beberapa saat.' : !items.length ? 'Pilih menu sebelum melanjutkan pembayaran.' : 'Coba kembali setelah kafe mengatur rekening transfer.'}</p>
            <Link className="button button-outline" to="/#menu"><ArrowLeft size={17} /> Kembali ke menu</Link>
          </div>
        )}
        {payment && (
          <form className="checkout-grid" noValidate onSubmit={send} aria-busy={busy}>
            <section className="flow-panel contact-panel" aria-labelledby="customer-title">
              <h2 id="customer-title">Informasi pemesan</h2>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="contact-name">Nama pemesan</label>
                  <input id="contact-name" ref={contactName} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" placeholder="Nama lengkap" maxLength={80} required disabled={busy} aria-invalid={Boolean(nameError)} aria-describedby={nameError ? 'name-error' : undefined} />
                  {nameError && <small id="name-error" className="field-error" role="alert">{errors.name}</small>}
                </div>
                <div className="field">
                  <label htmlFor="contact-phone">Nomor HP</label>
                  <input id="contact-phone" ref={contactPhone} value={phone} onChange={(event) => setPhone(event.target.value)} type="tel" autoComplete="tel" placeholder="08xxxxxxxxxx" maxLength={25} required disabled={busy} aria-invalid={Boolean(phoneError)} aria-describedby={phoneError ? 'phone-error' : 'phone-help'} />
                  {phoneError ? <small id="phone-error" className="field-error" role="alert">{errors.phone}</small> : <small id="phone-help">Dipakai untuk mengambil pesanan di kafe.</small>}
                </div>
              </div>
            </section>
            <OrderSummary lines={payment.items} items={items} total={total} button={submit} />
            <PaymentDetails transfer={payment.transfer} qr={payment.qr} total={total} changed={termsChanged} />
            <ProofUpload file={file} preparing={preparing} busy={busy} onSelect={selectFile} onRemove={clearFile} error={errors.proof} inputRef={fileRef} />
            <div className="checkout-feedback" ref={formMessage}>
              {errors.submit && <p className="notice notice-error" role="alert">{errors.submit}</p>}
              {busy && <div className="upload-progress" role="status"><progress aria-label="Mengirim bukti dan pesanan" /><span>Mengirim bukti dan pesanan…</span></div>}
            </div>
            <div className="checkout-mobile-action">
              <div className="total-line"><span>Total transfer</span><strong>{formatMoney(total)}</strong></div>
              {submit}
            </div>
          </form>
        )}
      </main>
    </>
  )
}
