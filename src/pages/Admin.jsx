import { useEffect, useRef, useState } from 'react'
import { onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { Eye, EyeOff } from 'lucide-react'
import AdminLayout from '../components/AdminLayout.jsx'
import AdminMenu from '../components/AdminMenu.jsx'
import AdminOrders from '../components/AdminOrders.jsx'
import AdminTransfer from '../components/AdminTransfer.jsx'
import Brand from '../components/Brand.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { adminConnection } from '../data/firebase.js'
import { verifyAdmin } from '../data/store.js'
import './admin.css'

const adminUsername = 'mwscoffee'
const adminUsernameEmail = 'mwscoffee@mwscoffee-8271f.firebaseapp.com'

function Login({ auth }) {
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const lock = useRef(false)

  async function login(event) {
    event.preventDefault()
    if (lock.current) return
    lock.current = true
    setBusy('login')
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
      lock.current = false
      setBusy('')
    }
  }

  async function resetPassword() {
    if (lock.current) return
    setMessage('')
    const email = identifier.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Isi alamat email admin terlebih dahulu.')
      return
    }
    lock.current = true
    setError('')
    setBusy('reset')
    try {
      await sendPasswordResetEmail(auth, email)
      setMessage('Jika email terdaftar, tautan pengaturan kata sandi akan dikirim ke email tersebut.')
    } catch {
      setError('Tautan belum bisa dikirim. Coba lagi beberapa saat.')
    } finally {
      lock.current = false
      setBusy('')
    }
  }

  return (
    <div className="admin-auth">
      <PageHeader label="Ke toko" />
      <main className="admin-login">
        <div className="admin-login-card">
          <Brand />
          <div className="login-heading"><h1>Masuk admin</h1><p>Kelola pesanan, menu, dan pembayaran MWS Coffee.</p></div>
          <form className="form-stack" onSubmit={login} aria-busy={Boolean(busy)}>
            <label className="field">Username atau email
              <input type="text" autoComplete="username" autoCapitalize="none" spellCheck={false}
                value={identifier} onChange={(event) => setIdentifier(event.target.value)} required disabled={Boolean(busy)} />
            </label>
            <div className="field">
              <label htmlFor="admin-password">Kata sandi</label>
              <div className="password-field">
                <input id="admin-password" type={visible ? 'text' : 'password'} autoComplete="current-password"
                  value={password} onChange={(event) => setPassword(event.target.value)} required disabled={Boolean(busy)} />
                <button className="icon-button plain" type="button" onClick={() => setVisible(!visible)}
                  aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} aria-pressed={visible} disabled={Boolean(busy)}>
                  {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>
            {error && <p className="notice notice-error" role="alert">{error}</p>}
            {message && <p className="notice notice-success" role="status">{message}</p>}
            <button type="submit" className="button button-primary full" disabled={Boolean(busy)}>{busy === 'login' ? 'Memproses…' : 'Masuk'}</button>
            <button className="text-link reset-link" type="button" onClick={resetPassword} disabled={Boolean(busy)}>{busy === 'reset' ? 'Mengirim tautan…' : 'Atur kata sandi'}</button>
          </form>
        </div>
      </main>
    </div>
  )
}

export default function Admin() {
  const { auth } = adminConnection()
  const [session, setSession] = useState({ state: 'loading', user: null })
  const [section, setSection] = useState('orders')

  useEffect(() => {
    document.title = 'Admin | MWS Coffee'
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

  if (session.state === 'signed-out') return <Login auth={auth} />

  if (session.state === 'admin') {
    return (
      <AdminLayout section={section} onNavigate={setSection} user={session.user} onSignOut={() => signOut(auth)}>
        {section === 'orders' && <AdminOrders />}
        {section === 'menu' && <AdminMenu />}
        {section === 'bank' && <AdminTransfer />}
      </AdminLayout>
    )
  }

  return (
    <div className="admin-auth">
      <PageHeader label="Ke toko" />
      <main className="admin-login">
        {session.state === 'loading' ? (
          <p className="route-loading" role="status">Memeriksa akun admin…</p>
        ) : (
          <div className="admin-login-card empty-panel">
            <h1>{session.state === 'denied' ? 'Akses admin diperlukan' : 'Akses belum bisa diperiksa'}</h1>
            <p>{session.state === 'denied' ? 'Masuk dengan akun admin yang terdaftar untuk MWS Coffee.' : 'Periksa koneksi lalu muat ulang halaman.'}</p>
            <button className="button button-primary" type="button" onClick={() => signOut(auth)}>Keluar</button>
          </div>
        )}
      </main>
    </div>
  )
}
