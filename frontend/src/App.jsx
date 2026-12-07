import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './auth'
import Layout from './components/Layout'
import Home from './pages/Home'
import Browse from './pages/Browse'
import ItemDetails from './pages/ItemDetails'
import Report from './pages/Report'
import EditItem from './pages/EditItem'
import MyReports from './pages/MyReports'
import Messages from './pages/Messages'
import Login from './pages/Login'
import Register from './pages/Register'
import Settings from './pages/Settings'
import Manage from './pages/Manage'
import NotFound from './pages/NotFound'
import Help from './pages/Help'

// Pages that need an account send visitors to sign in, then bring them back.
function RequireAuth({ children }) {
  const { user, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <div className="page-loading" aria-busy="true" />
  if (!user) return <Navigate to={`/login?from=${encodeURIComponent(location.pathname)}`} replace />
  return children
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="browse" element={<Browse />} />
        <Route path="help" element={<Help />} />
        <Route path="items/:id" element={<ItemDetails />} />
        <Route path="report" element={<Report />} />
        <Route path="items/:id/edit" element={<RequireAuth><EditItem /></RequireAuth>} />
        <Route path="my-reports" element={<RequireAuth><MyReports /></RequireAuth>} />
        <Route path="messages" element={<RequireAuth><Messages /></RequireAuth>} />
        <Route path="settings" element={<RequireAuth><Settings /></RequireAuth>} />
        <Route path="manage" element={<RequireAuth><Manage /></RequireAuth>} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
