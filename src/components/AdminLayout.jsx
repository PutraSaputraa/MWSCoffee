import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ClipboardList, Coffee, Landmark, LogOut, Menu } from 'lucide-react'
import Brand from './Brand.jsx'
import Dialog from './Dialog.jsx'

export const adminSections = [
  { id: 'orders', label: 'Pesanan', icon: ClipboardList },
  { id: 'menu', label: 'Menu', icon: Coffee },
  { id: 'bank', label: 'Rekening transfer', icon: Landmark },
]

export default function AdminLayout({ section, onNavigate, onSignOut, user, children }) {
  const [open, setOpen] = useState(false)
  const title = adminSections.find(({ id }) => id === section)?.label
  const userName = user.displayName || user.email

  function select(id) {
    onNavigate(id)
    setOpen(false)
    window.scrollTo(0, 0)
  }

  const links = (
    <nav className="admin-nav" aria-label="Navigasi admin">
      {adminSections.map(({ id, label, icon: Icon }) => (
        <button key={id} type="button" aria-current={section === id ? 'page' : undefined} onClick={() => select(id)}>
          <Icon size={19} strokeWidth={1.75} /> {label}
        </button>
      ))}
    </nav>
  )

  const footer = (
    <div className="admin-sidebar-footer">
      <Link to="/" className="admin-side-action">Ke toko <ArrowUpRight size={17} /></Link>
      <button type="button" className="admin-side-action" onClick={onSignOut}>Keluar <LogOut size={17} /></button>
    </div>
  )

  return (
    <div className="admin-workspace">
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
            <h1>{title}</h1>
          </div>
          <div className="admin-session">
            <span className="admin-initial" aria-hidden="true">{userName.slice(0, 1).toUpperCase()}</span>
            <span className="admin-user">{userName}</span>
          </div>
        </header>
        <main className="admin-content" key={section}>{children}</main>
      </div>
      {open && (
        <Dialog drawer title="Navigasi admin" className="admin-nav-drawer" onClose={() => setOpen(false)}>
          <div className="dialog-body">
            <Brand />
            {links}
          </div>
          <div className="dialog-footer">{footer}</div>
        </Dialog>
      )}
    </div>
  )
}
