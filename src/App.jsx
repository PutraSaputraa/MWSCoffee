import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Shop from './pages/Shop.jsx'

const Admin = lazy(() => import('./pages/Admin.jsx'))
const Receipt = lazy(() => import('./pages/Receipt.jsx'))

export default function App() {
  return (
    <Suspense fallback={<main className="route-loading" role="status">Memuat MWS Coffee…</main>}>
      <Routes>
        <Route path="/" element={<Shop />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/nota/:id" element={<Receipt />} />
        <Route path="*" element={<Shop />} />
      </Routes>
    </Suspense>
  )
}
