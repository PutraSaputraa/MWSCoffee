import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { ArrowLeft, ClipboardList, Coffee, Landmark, LockKeyhole, LogOut } from 'lucide-react'
import Brand from '../components/Brand.jsx'
import AdminMenu from '../components/AdminMenu.jsx'
import AdminOrders from '../components/AdminOrders.jsx'
import { adminConnection } from '../data/firebase.js'
import { updateTransfer, verifyAdmin, watchTransfer } from '../data/store.js'
import './admin.css'

const tabs = [
  { id: 'orders', label: 'Pesanan', icon: ClipboardList },
  { id: 'menu', label: 'Menu', icon: Coffee },
  { id: 'bank', label: 'Rekening transfer', icon: Landmark },
]

const adminUsername = 'mwscoffee'
const adminUsernameEmail = 'mwscoffee@mwscoffee-8271f.firebaseapp.com'

function Login({ auth }) {
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function login(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const entered = identifier.trim()
      const email = entered.toLowerCase() === adminUsername ? adminUsernameEmail : entered
      await signInWithEmailAndPassword(auth, email, password)
    } catch (problem) {
      setError(problem.code === 'auth/network-request-failed'
        ? 'Koneksi ke Firebase terputus. Coba lagi.'
        : 'Username, email, atau kata sandi tidak cocok.')
    } finally {
      setBusy(false)
    }
  }

  async function resetPassword() {
    setMessage('')
    const email = identifier.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Isi alamat email admin terlebih dahulu.')
      return
    }
    setError('')
    setBusy(true)
    try {
      await sendPasswordResetEmail(auth, email)
      setMessage('Jika email terdaftar, tautan pengaturan kata sandi akan dikirim ke email tersebut.')
    } catch {
      setError('Tautan belum bisa dikirim. Coba lagi beberapa saat.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="admin-login">
      <div className="admin-login-card">
        <span className="empty-icon"><LockKeyhole size={24} /></span>
        <h1>Masuk admin</h1>
        <p>Kelola pesanan, menu, dan rekening MWS Coffee.</p>
        <form className="form-stack" onSubmit={login}>
          <label className="field">Username atau email
            <input type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} value={identifier} onChange={(event) => setIdentifier(event.target.value)} required />
          </label>
          <label className="field">Kata sandi
            <input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </label>
          {error && <p className="notice notice-error" role="alert">{error}</p>}
          {message && <p className="notice" role="status">{message}</p>}
          <button type="submit" className="button button-primary full" disabled={busy}>{busy ? 'Memproses…' : 'Masuk'}</button>
          <button className="text-link reset-link" type="button" onClick={resetPassword} disabled={busy}>Atur kata sandi</button>
        </form>
      </div>
    </main>
  )
}

function TransferEditor() {
  const [transfer, setTransfer] = useState(undefined)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => watchTransfer(setTransfer, () => setError('Rekening belum bisa dimuat.'), true), [])

  async function save(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const payment = {
      bank: form.get('bank').trim(),
      holder: form.get('holder').trim(),
      accountNumber: form.get('accountNumber').replace(/\s/g, ''),
    }
    setError('')
    setMessage('')
    if (payment.bank.length < 2 || payment.holder.length < 2 || !/^\d{5,30}$/.test(payment.accountNumber)) {
      setError('Isi bank, nama pemilik, dan nomor rekening dengan 5 sampai 30 digit.')
      return
    }
    setSaving(true)
    try {
      await updateTransfer(payment)
      setMessage('Rekening transfer tersimpan dan tampil saat checkout.')
    } catch {
      setError('Rekening gagal disimpan. Periksa koneksi dan coba lagi.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="admin-panel transfer-panel" aria-labelledby="transfer-title">
      <h2 id="transfer-title">Rekening transfer</h2>
      <p>Pembeli melihat rekening ini saat akan membayar pesanan.</p>
      {transfer === null && <p className="notice">Isi rekening untuk membuka pemesanan online.</p>}
      {transfer === undefined ? (
        <p role={error ? 'alert' : 'status'}>{error || 'Memuat rekening…'}</p>
      ) : (
        <form className="form-stack" onSubmit={save} key={transfer ? [transfer.bank, transfer.holder, transfer.accountNumber].join('|') : 'new'}>
          <label className="field">Nama bank
            <input name="bank" placeholder="Contoh BCA" defaultValue={transfer?.bank} minLength={2} maxLength={40} required disabled={saving} />
          </label>
          <label className="field">Nama pemilik rekening
            <input name="holder" defaultValue={transfer?.holder} minLength={2} maxLength={80} required disabled={saving} />
          </label>
          <label className="field">Nomor rekening
            <input name="accountNumber" inputMode="numeric" defaultValue={transfer?.accountNumber} maxLength={35} required disabled={saving} />
          </label>
          {error && <p className="notice notice-error" role="alert">{error}</p>}
          {message && <p className="notice" role="status">{message}</p>}
          <button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan rekening'}</button>
        </form>
      )}
    </section>
  )
}

export default function Admin() {
  const { auth } = adminConnection()
  const [session, setSession] = useState({ state: 'loading', user: null })
  const [tab, setTab] = useState('orders')

  useEffect(() => {
    document.title = 'Panel admin | MWS Coffee'
    window.scrollTo(0, 0)
    let revision = 0

    const stop = onAuthStateChanged(auth, async (user) => {
      const check = ++revision
      if (!user) {
        setSession({ state: 'signed-out', user: null })
        return
      }
      setSession({ state: 'loading', user })
      try {
        const allowed = await verifyAdmin(user)
        if (check === revision) setSession({ state: allowed ? 'admin' : 'denied', user })
      } catch {
        if (check === revision) setSession({ state: 'unavailable', user })
      }
    })

    return () => { revision += 1; stop() }
  }, [auth])

  return (
    <div className="admin-site">
      <header className="site-header">
        <div className="shell header-inner simple-header">
          <Brand />
          <div className="admin-header-actions">
            <Link className="text-link" to="/"><ArrowLeft size={16} /> <span>Ke toko</span></Link>
            {session.user && <button className="button button-outline button-small" type="button" onClick={() => signOut(auth)}><LogOut size={16} /> Keluar</button>}
          </div>
        </div>
      </header>
      {session.state === 'loading' && <main className="route-loading" role="status">Memeriksa akun admin…</main>}
      {session.state === 'signed-out' && <Login auth={auth} />}
      {(session.state === 'denied' || session.state === 'unavailable') && (
        <main className="empty-panel admin-login">
          <span className="empty-icon"><LockKeyhole size={24} /></span>
          <h1>{session.state === 'denied' ? 'Akses admin diperlukan' : 'Akses belum bisa diperiksa'}</h1>
          <p>{session.state === 'denied' ? 'Masuk dengan akun admin yang terdaftar untuk MWS Coffee.' : 'Periksa koneksi lalu muat ulang halaman.'}</p>
          <button className="button button-primary" type="button" onClick={() => signOut(auth)}>Keluar</button>
        </main>
      )}
      {session.state === 'admin' && (
        <main className="shell admin-main">
          <div className="admin-heading">
            <div><p className="overline section-overline"><span /> MWS COFFEE</p><h1>Panel admin</h1></div>
            <span className="admin-user">{session.user.displayName || session.user.email}</span>
          </div>
          <nav className="admin-tabs" aria-label="Panel admin">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button type="button" aria-current={tab === id ? 'page' : undefined} key={id} onClick={() => setTab(id)}>
                <Icon size={18} strokeWidth={1.8} /> {label}
              </button>
            ))}
          </nav>
          {tab === 'orders' && <AdminOrders />}
          {tab === 'menu' && <AdminMenu />}
          {tab === 'bank' && <TransferEditor />}
        </main>
      )}
    </div>
  )
}
