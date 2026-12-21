import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, FileImage, LockKeyhole, ShoppingBag, Upload, X } from 'lucide-react'
import CopyButton from '../components/CopyButton.jsx'
import { useOrdering } from '../components/OrderingLayout.jsx'
import ProductImage from '../components/ProductImage.jsx'
import { recoverAttempt, sendGuestOrder } from '../data/api.js'
import { formatMoney, nationalPhone, orderTotal, sameTransfer, validPhone } from '../data/format.js'
import { cartSignature, markCheckout, saveCheckoutStage } from '../data/localShop.js'
import { prepareProof } from '../data/proof.js'
import { watchPaymentQr } from '../data/store.js'
import { useBlobUrl } from '../data/useBlobUrl.js'

function checkoutLines(items) {
  return items.map(({ id, name, quantity, unitPrice }) => ({ productId: id, name, quantity, unitPrice }))
    .sort((first, second) => first.productId.localeCompare(second.productId))
}

function OrderSummary({ lines, items, total }) {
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
      <p className="summary-note"><ShoppingBag size={16} /> Diambil di MWS Coffee</p>
    </aside>
  )
}

function PaymentDetails({ transfer, qr, total }) {
  const url = useBlobUrl(qr?.image)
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

const stages = ['Informasi pelanggan', 'Review pesanan', 'Pembayaran', 'Konfirmasi']
const actionLabels = ['Tinjau pesanan', 'Lanjut ke pembayaran', 'Tinjau sebelum kirim', 'Kirim pesanan']

function CheckoutSteps({ step }) {
  return (
    <ol className="checkout-steps" aria-label="Tahapan checkout">
      {stages.map((label, index) => (
        <li key={label} aria-current={index === step ? 'step' : undefined} className={index < step ? 'done' : undefined}>
          <span aria-hidden="true">{index + 1}</span>{label}
        </li>
      ))}
    </ol>
  )
}

function Review({ items, name, phone, note, final, filename }) {
  return (
    <section className="flow-panel checkout-review" aria-labelledby="checkout-review-title">
      <h2 id="checkout-review-title">{final ? 'Konfirmasi pesanan' : 'Tinjau pesanan'}</h2>
      <dl className="order-data">
        <div><dt>Nama pemesan</dt><dd>{name}</dd></div>
        <div><dt>Nomor HP</dt><dd>{phone}</dd></div>
        {note.trim() && <div className="checkout-note-review"><dt>Catatan</dt><dd>{note.trim()}</dd></div>}
      </dl>
      <ul className="receipt-items">
        {items.map((line) => (
          <li key={line.productId}><span>{line.quantity} × {line.name}</span><strong>{formatMoney(line.unitPrice * line.quantity)}</strong></li>
        ))}
      </ul>
      {final && <div className="confirm-proof"><FileImage size={19} aria-hidden="true" /><div><strong>Bukti transfer siap dikirim</strong><span>{filename}</span></div></div>}
      <div className="total-line"><span>Total pembayaran</span><strong>{formatMoney(orderTotal(items))}</strong></div>
      <p className="summary-note"><ShoppingBag size={16} aria-hidden="true" /> Ambil pesanan di MWS Coffee setelah statusnya siap.</p>
    </section>
  )
}

export default function Checkout() {
  const { products, available: items, items: allItems, missing, cart, draft, transfer: settings, catalogError, completeOrder } = useOrdering()
  const [configuredQr, setConfiguredQr] = useState(undefined)
  const [payment, setPayment] = useState(null)
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const [file, setFile] = useState(null)
  const [errors, setErrors] = useState({})
  const [preparing, setPreparing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(null)
  const [recovering, setRecovering] = useState(Boolean(draft?.sending))
  const originalDraft = useRef(draft)
  const submitLock = useRef(false)
  const fileVersion = useRef(0)
  const stageRef = useRef(null)
  const fileRef = useRef(null)
  const contactName = useRef(null)
  const contactPhone = useRef(null)
  const formMessage = useRef(null)

  const availableQr = configuredQr?.enabled && sameTransfer(configuredQr.transfer, settings.value) ? configuredQr : null
  const loading = recovering || (!catalogError && (!products || settings.value === undefined || configuredQr === undefined))
  const blocked = Boolean(missing.length || allItems.length !== items.length)

  useEffect(() => {
    document.title = 'Checkout | MWS Coffee'
    const stop = watchPaymentQr(setConfiguredQr, () => setConfiguredQr(null))
    return () => { fileVersion.current += 1; stop() }
  }, [])

  useEffect(() => {
    if (submitLock.current || !originalDraft.current?.sending) return undefined
    let live = true
    const { attempt, signature } = originalDraft.current
    recoverAttempt(attempt).then((order) => {
      if (live && order) completeOrder(order, attempt, signature)
    }).catch(() => {}).finally(() => {
      if (live) setRecovering(false)
    })
    return () => { live = false }
  }, [completeOrder])

  useEffect(() => {
    if (!payment && !blocked && !recovering && items.length && settings.value && configuredQr !== undefined) {
      setPayment({ items: checkoutLines(items), transfer: settings.value, qr: availableQr, signature: cartSignature(cart) })
    }
  }, [payment, blocked, recovering, cart, items, settings.value, configuredQr, availableQr])

  const termsChanged = payment && (blocked || !sameTransfer(payment.transfer, settings.value)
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

  function goTo(index) {
    setStep(index)
    setErrors({})
    if (payment) saveCheckoutStage(payment.signature, index)
    requestAnimationFrame(() => {
      stageRef.current?.focus({ preventScroll: true })
      stageRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
    })
  }

  async function next(event) {
    event.preventDefault()
    if (submitLock.current || !payment || termsChanged || catalogError || preparing) return
    const normalized = nationalPhone(phone)
    if (step === 0) {
      const invalid = {}
      if (name.trim().length < 2) invalid.name = 'Masukkan nama pemesan minimal dua karakter.'
      if (!validPhone(normalized)) invalid.phone = 'Masukkan nomor HP Indonesia, diawali 08 atau +62.'
      if (invalid.name || invalid.phone) {
        setErrors(invalid)
        if (invalid.name) contactName.current?.focus()
        else contactPhone.current?.focus()
        return
      }
    }
    if (step === 2 && !file) {
      setErrors({ proof: 'Unggah bukti transfer untuk melanjutkan.' })
      fileRef.current?.parentElement.querySelector('.upload-drop')?.focus()
      return
    }
    if (step < 3) {
      goTo(step + 1)
      return
    }
    if (!navigator.onLine) {
      setErrors({ submit: 'Sambungkan perangkat ke internet sebelum mengirim pesanan.' })
      return
    }

    submitLock.current = true
    setBusy(true)
    setProgress(null)
    setErrors({})
    try {
      const attempt = await markCheckout(payment.signature)
      const order = await sendGuestOrder({
        attempt, customerName: name.trim(), phone: normalized, note: note.trim(), items: payment.items,
        transfer: payment.transfer, qrRevision: payment.qr?.revision ?? null, proof: file.image,
      }, setProgress)
      completeOrder(order, attempt, payment.signature)
    } catch (problem) {
      setErrors({ submit: typeof problem.status === 'number' ? problem.message : 'Pesanan belum berhasil dikirim. Periksa koneksi dan coba lagi.' })
      formMessage.current?.scrollIntoView({ block: 'nearest' })
    } finally {
      submitLock.current = false
      setBusy(false)
    }
  }

  return (
    <div className="shell checkout-page guest-checkout">
      <header className="customer-page-heading">
        <Link className="text-link" to="/cart"><ArrowLeft size={16} /> Keranjang</Link>
        <h1>Checkout</h1>
        {step === 0 && !recovering && originalDraft.current?.stage > 0 && originalDraft.current.signature === payment?.signature
          && <p>Keranjang sebelumnya dipulihkan. Isi kembali informasi pemesan dan bukti transfer jika diperlukan.</p>}
      </header>
      {!payment && loading && <div className="flow-loading" role="status" aria-label={recovering ? 'Memeriksa pesanan sebelumnya' : 'Memuat pembayaran'}><div className="skeleton" /><div className="skeleton" /></div>}
      {!payment && !loading && (
        <div className="empty-panel flow-empty">
          <ShoppingBag size={28} strokeWidth={1.4} />
          <h2>{catalogError || settings.error ? 'Pembayaran belum bisa dimuat' : blocked ? 'Keranjang perlu diperbarui' : !items.length ? 'Keranjang kosong' : 'Rekening pembayaran belum tersedia'}</h2>
          <p>{blocked ? 'Hapus item yang tidak tersedia dari keranjang.' : items.length ? 'Periksa kembali atau coba beberapa saat lagi.' : 'Pilih menu sebelum melanjutkan pembayaran.'}</p>
          <Link className="button button-outline" to={blocked || items.length ? '/cart' : '/menu'}>Kembali ke {blocked || items.length ? 'keranjang' : 'menu'}</Link>
        </div>
      )}
      {payment && (
        <>
          <CheckoutSteps step={step} />
          <form className="checkout-stage-grid" noValidate onSubmit={next} aria-busy={busy}>
            <div className="checkout-stage" ref={stageRef} tabIndex={-1} role="group" aria-label={stages[step]}>
              {(termsChanged || catalogError) && <div className="notice" role="alert">
                <p>Menu atau instruksi pembayaran berubah. Periksa keranjang. Jika sudah membayar, tunjukkan bukti ke staf kafe.</p>
                <Link to="/cart" className="text-link">Periksa keranjang <ArrowRight size={16} /></Link>
              </div>}
              {step === 0 && (
                <section className="flow-panel contact-panel" aria-labelledby="customer-title">
                  <h2 id="customer-title">Informasi pemesan</h2>
                  <div className="field-row">
                    <div className="field">
                      <label htmlFor="contact-name">Nama pemesan</label>
                      <input id="contact-name" ref={contactName} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" placeholder="Nama lengkap" maxLength={80} required aria-invalid={Boolean(nameError)} aria-describedby={nameError ? 'name-error' : undefined} />
                      {nameError && <small id="name-error" className="field-error" role="alert">{errors.name}</small>}
                    </div>
                    <div className="field">
                      <label htmlFor="contact-phone">Nomor HP</label>
                      <input id="contact-phone" ref={contactPhone} value={phone} onChange={(event) => setPhone(event.target.value)} type="tel" autoComplete="tel" placeholder="08xxxxxxxxxx" maxLength={25} required aria-invalid={Boolean(phoneError)} aria-describedby={phoneError ? 'phone-error' : 'phone-help'} />
                      {phoneError ? <small id="phone-error" className="field-error" role="alert">{errors.phone}</small> : <small id="phone-help">Dipakai saat mengambil pesanan.</small>}
                    </div>
                  </div>
                  <label className="field guest-note">Catatan untuk kafe (opsional)
                    <textarea value={note} maxLength={240} rows={2} onChange={(event) => setNote(event.target.value)} placeholder="Contoh, tanpa sedotan" />
                  </label>
                </section>
              )}
              {(step === 1 || step === 3) && <Review items={payment.items} name={name} phone={nationalPhone(phone)} note={note} final={step === 3} filename={file?.name} />}
              {step === 2 && !termsChanged && !catalogError && (
                <>
                  <PaymentDetails transfer={payment.transfer} qr={payment.qr} total={total} />
                  <ProofUpload file={file} preparing={preparing} busy={busy} onSelect={selectFile} onRemove={clearFile} error={errors.proof} inputRef={fileRef} />
                </>
              )}
              <div ref={formMessage} className="stage-feedback">
                {errors.submit && <p className="notice notice-error" role="alert">{errors.submit}</p>}
                {busy && <div className="upload-progress" role="status">
                  <progress aria-label="Mengirim bukti pembayaran" max={100} value={progress ?? undefined} />
                  <span>{progress === 100 ? 'Menunggu konfirmasi server…' : 'Mengirim bukti dan pesanan…'}</span>
                </div>}
              </div>
              <div className="checkout-stage-actions">
                {step > 0 && <button type="button" className="button button-outline" onClick={() => goTo(step - 1)} disabled={busy}><ArrowLeft size={17} /> Kembali</button>}
                <button type="submit" className="button button-primary" disabled={busy || preparing || Boolean(termsChanged) || catalogError}>
                  {busy ? 'Mengirim…' : actionLabels[step]} {!busy && <ArrowRight size={18} />}
                </button>
              </div>
            </div>
            <OrderSummary lines={payment.items} items={items} total={total} />
          </form>
        </>
      )}
    </div>
  )
}
