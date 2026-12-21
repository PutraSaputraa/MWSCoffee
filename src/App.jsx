import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import OrderingLayout from './components/OrderingLayout.jsx'
import Home, { AboutPage, MenuPage } from './pages/Shop.jsx'

const Admin = lazy(() => import('./pages/Admin.jsx'))
const Checkout = lazy(() => import('./pages/Checkout.jsx'))
const Receipt = lazy(() => import('./pages/Receipt.jsx'))
const Cart = lazy(() => import('./pages/Cart.jsx'))
const Orders = lazy(() => import('./pages/Orders.jsx'))
const AdminDashboard = lazy(() => import('./pages/AdminDashboard.jsx'))
const AdminOrders = lazy(() => import('./components/AdminOrders.jsx'))
const AdminOrderDetail = lazy(() => import('./pages/AdminOrderDetail.jsx'))
const AdminMenu = lazy(() => import('./components/AdminMenu.jsx'))
const AdminTransfer = lazy(() => import('./components/AdminTransfer.jsx'))

function FirstPage() {
  const { hash } = useLocation()
  if (hash === '#menu') return <Navigate to="/menu" replace />
  if (hash === '#tentang') return <Navigate to="/about" replace />
  return <Home />
}

function LegacyReceipt() {
  const { id } = useParams()
  return <Navigate to={`/orders/${id}`} replace />
}

export default function App() {
  return (
    <Suspense fallback={<main className="route-loading" role="status">Memuat MWS Coffee…</main>}>
      <Routes>
        <Route element={<OrderingLayout />}>
          <Route path="/" element={<FirstPage />} />
          <Route path="/menu" element={<MenuPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/:id" element={<Receipt />} />
          <Route path="/nota/:id" element={<LegacyReceipt />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
        <Route path="/admin" element={<Admin />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="orders/:id" element={<AdminOrderDetail />} />
          <Route path="menu" element={<AdminMenu />} />
          <Route path="payment-settings" element={<AdminTransfer />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
