import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import OrderingLayout from './components/OrderingLayout.jsx'
import Shop from './pages/Shop.jsx'

const Admin = lazy(() => import('./pages/Admin.jsx'))
const Checkout = lazy(() => import('./pages/Checkout.jsx'))
const Receipt = lazy(() => import('./pages/Receipt.jsx'))

export default function App() {
  return (
    <Suspense fallback={<main className="route-loading" role="status">Memuat MWS Coffee…</main>}>
      <Routes>
        <Route element={<OrderingLayout />}>
          <Route path="/" element={<Shop />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="*" element={<Shop />} />
        </Route>
        <Route path="/admin" element={<Admin />} />
        <Route path="/nota/:id" element={<Receipt />} />
      </Routes>
    </Suspense>
  )
}
