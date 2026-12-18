import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import Brand from './Brand.jsx'

export default function PageHeader({ to = '/', label = 'Ke beranda' }) {
  return (
    <header className="site-header page-header">
      <div className="shell header-inner">
        <Brand />
        <Link className="text-link" to={to}><ArrowLeft size={17} /> {label}</Link>
      </div>
    </header>
  )
}
