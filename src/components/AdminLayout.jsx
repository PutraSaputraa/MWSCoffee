import { createContext, useContext, useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { ArrowUpRight, ChartNoAxesColumnIncreasing, ClipboardList, Coffee, Landmark, LogOut, Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import Brand from './Brand.jsx'
import Dialog from './Dialog.jsx'
import { adminRequest } from '../data/api.js'
import { setShopPreference, useLocalShop } from '../data/localShop.js'
import { watchAdminActivity } from '../data/store.js'

const sections = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: ChartNoAxesColumnIncreasing },
  { to: '/admin/orders', label: 'Pesanan', icon: ClipboardList },
  { to: '/admin/menu', label: 'Menu', icon: Coffee },
  { to: '/admin/payment-settings', label: 'Rekening Transfer', icon: Landmark },
]

const AdminActivity = createContext(0)

export function useAdminData(endpoint, query, enabled = true) {
  const activity = useContext(AdminActivity)
  const [refresh, setRefresh] = useState(0)
  const [view, setView] = useState(null)
  const requestKey = new URLSearchParams(query).toString()
  const requestId = endpoint + '?' + requestKey

  useEffect(() => {
    if (!enabled) return undefined
    const controller = new AbortController()
    adminRequest(endpoint, { query: new URLSearchParams(requestKey), signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setView({ id: requestId, data, error: '' }) })
      .catch((error) => {
        if (!controller.signal.aborted) setView((previous) => ({
          id: requestId, data: previous?.id === requestId ? previous.data : null, error: error.message,
        }))
      })
    return () => controller.abort()
  }, [endpoint, requestKey, requestId, activity, refresh, enabled])

  const current = enabled && view?.id === requestId ? view : null
  return { data: current?.data, error: current?.error, loading: enabled && !current, retry: () => setRefresh((value) => value + 1) }
}

export default function AdminLayout({ onSignOut, user, children }) {
  const { pathname } = useLocation()
  const { preferences } = useLocalShop()
  const [open, setOpen] = useState(false)
  const [activity, setActivity] = useState(0)
  const compact = preferences.compactAdmin ?? false
  const section = sections.find(({ to }) => pathname.startsWith(to))
  const title = pathname.startsWith('/admin/orders/') ? 'Detail pesanan' : section?.label ?? 'Dashboard'
  const userName = user.displayName || user.email || 'Admin'

  useEffect(() => {
    document.title = `${title} | Admin MWS Coffee`
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, title])

  useEffect(() => {
    let ready = false
    let retry
    function update() { setActivity((value) => value + 1) }
    const stop = watchAdminActivity(() => {
      if (ready) update()
      ready = true
    }, () => { retry = window.setInterval(update, 45000) })
    return () => { stop(); window.clearInterval(retry) }
  }, [])

  const links = (
    <nav className="admin-nav" aria-label="Navigasi admin">
      {sections.map(({ to, label, icon: Icon }) => (
        <NavLink to={to} key={to} onClick={() => setOpen(false)} title={label}>
          <Icon size={19} strokeWidth={1.75} aria-hidden="true" /><span>{label}</span>
        </NavLink>
      ))}
    </nav>
  )
  const footer = (
    <div className="admin-sidebar-footer">
      <Link to="/" className="admin-side-action" title="Ke toko"><span>Ke toko</span><ArrowUpRight size={17} aria-hidden="true" /></Link>
      <button type="button" className="admin-side-action" onClick={onSignOut} title="Keluar"><span>Keluar</span><LogOut size={17} aria-hidden="true" /></button>
    </div>
  )

  return (
    <div className={compact ? 'admin-workspace compact-admin' : 'admin-workspace'}>
      <aside className="admin-sidebar">
        <Brand />
        {links}
        {footer}
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-start">
            <button className="icon-button plain admin-menu-trigger" type="button" aria-label="Buka navigasi admin" aria-haspopup="dialog" onClick={() => setOpen(true)}>
              <Menu size={23} />
            </button>
            <button className="icon-button plain admin-sidebar-toggle" type="button"
              aria-label={compact ? 'Lebarkan sidebar admin' : 'Perkecil sidebar admin'} onClick={() => setShopPreference('compactAdmin', !compact)}>
              {compact ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
            </button>
            <h1>{title}</h1>
          </div>
          <div className="admin-session">
            <span className="admin-initial" aria-hidden="true">{userName.slice(0, 1).toUpperCase()}</span>
            <span className="admin-user">{userName}</span>
          </div>
        </header>
        <main className="admin-content">
          <AdminActivity.Provider value={activity}>{children}</AdminActivity.Provider>
        </main>
      </div>
      {open && (
        <Dialog drawer title="Navigasi admin" className="admin-nav-drawer" onClose={() => setOpen(false)}>
          <div className="dialog-body"><Brand />{links}</div>
          <div className="dialog-footer">{footer}</div>
        </Dialog>
      )}
    </div>
  )
}
