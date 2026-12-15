import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Placeholder from './pages/Placeholder'

function Protected({ children }) {
  const { session, loading } = useAuth()
  if (loading) return <div className="center">Loading...</div>
  return session ? children : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Protected><Layout /></Protected>}>
        <Route index element={<Dashboard />} />
        <Route path="customers" element={<Placeholder title="Customers" />} />
        <Route path="car-logs" element={<Placeholder title="Cars Daily Data" />} />
        <Route path="rto" element={<Placeholder title="RTO Work" />} />
        <Route path="services" element={<Placeholder title="Car Service" />} />
        <Route path="dealers" element={<Placeholder title="Dealers" />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}