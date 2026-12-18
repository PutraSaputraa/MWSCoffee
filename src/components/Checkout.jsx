import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft, ArrowRight, Check, Copy, Landmark, Minus, Plus, ShoppingBag, Upload, X,
} from 'lucide-react'
import Dialog from './Dialog.jsx'
import { productPhoto } from '../data/catalog.js'
import { formatMoney, MAX_QUANTITY, nationalPhone, orderTotal, validPhone } from '../data/format.js'
import { prepareProof } from '../data/proof.js'
import { createOrderId, submitOrder } from '../data/store.js'

function checkoutLines(items) {
  return items.map(({ id, name, quantity, unitPrice }) => ({ productId: id, name, quantity, unitPrice }))
    .sort((a, b) => a.productId.localeCompare(b.productId))
}

export default function Checkout({ items, onQuantity, onClose, onComplete, paymentConfig, catalogError }) {
  const [payment, setPayment] = useState(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [fileError, setFileError] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const orderId = useRef(null)
  const submitLock = useRef(false)
  const detailsRef = useRef(null)
  const currentTransfer = paymentConfig.value
  const transfer = payment?.transfer ?? currentTransfer
  const showDemoQr = transfer?.bank.toUpperCase() === 'BSI'
    && transfer.holder.toLowerCase() === 'saputra'
    && transfer.accountNumber === '7320585036'
  const total = orderTotal(payment?.items ?? items)
  const hasItems = items.length > 0
  const termsChanged = payment !== null && (
    currentTransfer?.bank !== transfer.bank || currentTransfer?.holder !== transfer.holder
    || currentTransfer?.accountNumber !== transfer.accountNumber
    || JSON.stringify(payment.items) !== JSON.stringify(checkoutLines(items))
  )

  useEffect(() => {
    if (payment) detailsRef.current?.focus()
  }, [payment])

  async function copyAccount() {
    try {
      await navigator.clipboard.writeText(transfer.accountNumber)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  async function send(event) {
    event.preventDefault()
    if (submitLock.current || !payment || termsChanged || catalogError) return
    if (!navigator.onLine) {
      setError('Sambungkan perangkat ke internet sebelum mengirim pesanan.')
      return
    }
    const normalized = nationalPhone(phone)
    if (!validPhone(normalized)) {
      setError('Masukkan nomor HP Indonesia yang valid, diawali 08 atau +62.')
      return
    }
    if (name.trim().length < 2) {
      setError('Masukkan nama pemesan minimal dua karakter.')
      return
    }
    if (!file) {
      setFileError('Unggah bukti transfer untuk melanjutkan.')
      return
    }

    submitLock.current = true
    setBusy(true)
    setError('')
    setFileError('')

    try {
      let proof
      try {
        proof = await prepareProof(file)
      } catch (problem) {
        setFileError(problem.message)
        return
      }
      orderId.current ??= createOrderId()
      const order = await submitOrder({
        id: orderId.current,
        customerName: name.trim(),
        phone: normalized,
        items: payment.items,
        transfer,
        proof,
      })
      onComplete(order)
    } catch (problem) {
      setError(problem.code === 'permission-denied'
        ? 'Menu, harga, atau rekening mungkin baru berubah. Periksa kembali sebelum mengirim.'
        : 'Pesanan belum berhasil dikirim. Periksa koneksi dan coba lagi.')
    } finally {
      submitLock.current = false
      setBusy(false)
    }
  }

  return (
    <Dialog title={payment ? 'Pembayaran' : 'Keranjang'} onClose={onClose} busy={busy} drawer>
      {!payment ? (
        <>
          <div className="dialog-body cart-body">
            {hasItems ? (
              <ul className="cart-list">
                {items.map((item) => (
                  <li className="cart-row" key={item.id}>
                    <img src={productPhoto(item)} alt="" width="70" height="72" />
                    <div className="cart-row-text">
                      <strong>{item.name}</strong>
                      <span>{formatMoney(item.unitPrice)}</span>
                      <div className="quantity">
                        <button type="button" aria-label={`Kurangi ${item.name}`} onClick={() => onQuantity(item.id, -1)}><Minus size={14} /></button>
                        <span>{item.quantity}</span>
                        <button type="button" aria-label={`Tambah ${item.name}`} onClick={() => onQuantity(item.id, 1)} disabled={item.quantity >= MAX_QUANTITY}><Plus size={14} /></button>
                      </div>
                    </div>
                    <button type="button" className="icon-button plain" aria-label={`Hapus ${item.name}`} onClick={() => onQuantity(item.id, -item.quantity)}><X size={17} /></button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="empty-panel">
                <span className="empty-icon"><ShoppingBag size={25} /></span>
                <h3>Keranjang masih kosong</h3>
                <p>Pilih kopi, minuman, atau pastry dari menu.</p>
                <a href="#menu" className="button button-outline" onClick={onClose}>Kembali ke menu <ArrowRight size={16} /></a>
              </div>
            )}
            {hasItems && (catalogError || paymentConfig.error) && <p className="notice" role="alert">Data pemesanan belum bisa dimuat.</p>}
            {hasItems && !catalogError && !paymentConfig.error && transfer === null && <p className="notice">Pemesanan dibuka setelah rekening kafe tersedia.</p>}
          </div>
          {hasItems && (
            <div className="dialog-footer">
              <div className="total-line"><span>Total pesanan</span><strong>{formatMoney(total)}</strong></div>
              <button type="button" className="button button-primary full" onClick={() => {
                setCopied(false)
                setPayment({ items: checkoutLines(items), transfer })
              }} disabled={!transfer || catalogError}>
                {transfer === undefined ? 'Memuat rekening…' : 'Lanjut ke pembayaran'} <ArrowRight size={17} />
              </button>
            </div>
          )}
        </>
      ) : (
        <form className="checkout-form" onSubmit={send}>
          <div className="dialog-body form-stack">
            <button type="button" className="text-link" onClick={() => { setPayment(null); setError('') }} disabled={busy}>
              <ArrowLeft size={16} /> Kembali ke keranjang
            </button>
            <h3 ref={detailsRef} tabIndex={-1}>Data pengambilan</h3>
            <label className="field">Nama pemesan
              <input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Nama lengkap" required minLength={2} maxLength={80} disabled={busy} />
            </label>
            <label className="field">Nomor HP
              <input autoComplete="tel" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="08xxxxxxxxxx" required maxLength={25} disabled={busy} />
              <small>Nomor ini bisa dipakai untuk klaim pesanan di kafe.</small>
            </label>

            <div className="transfer-box">
              <div className="transfer-title"><Landmark size={19} /><strong>Transfer bank</strong></div>
              {transfer ? (
                <>
                  <span>{transfer.bank} · {transfer.holder}</span>
                  <div className="transfer-number">
                    <strong>{transfer.accountNumber}</strong>
                    <button type="button" className="icon-button plain" aria-label={copied ? 'Nomor tersalin' : 'Salin nomor rekening'} onClick={copyAccount}>
                      {copied ? <Check size={17} /> : <Copy size={17} />}
                    </button>
                  </div>
                  <p>Transfer tepat sebesar {formatMoney(total)}, lalu unggah bukti di bawah.</p>
                </>
              ) : <p>Rekening pembayaran belum tersedia.</p>}
            </div>

            {showDemoQr && (
              <figure className="demo-qr">
                <img src="/images/qr-pembayaran-demo.webp" width="112" height="112" alt="Kode QR demo" />
                <figcaption>
                  <strong>QR demo</strong>
                  <span>Membuka YouTube saat dipindai.</span>
                </figcaption>
              </figure>
            )}

            <label className="field">Bukti transfer
              <span className="file-input">
                <Upload size={19} />
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { setFile(event.target.files[0] ?? null); setFileError('') }} disabled={busy} />
              </span>
              <small>JPG, PNG, atau WebP · maksimal 12 MB</small>
            </label>
            {fileError && <p className="notice notice-error" role="alert">{fileError}</p>}
            {termsChanged && <p className="notice" role="alert">Menu atau rekening berubah. Jika sudah transfer, tunjukkan bukti ke tim kafe. Jika belum, kembali ke keranjang untuk memeriksa perubahan.</p>}
            {error && <p className="notice notice-error" role="alert">{error}</p>}
          </div>
          <div className="dialog-footer">
            <div className="total-line"><span>Total transfer</span><strong>{formatMoney(total)}</strong></div>
            <button type="submit" className="button button-primary full" disabled={busy || termsChanged || catalogError}>
              {busy ? 'Mengirim pesanan…' : 'Kirim pesanan'} {!busy && <ArrowRight size={17} />}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
