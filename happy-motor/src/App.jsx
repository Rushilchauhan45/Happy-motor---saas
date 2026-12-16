import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Placeholder from './pages/Placeholder'
import Customers from './pages/Customers'
import CarLogs from './pages/CarLogs'
import CarServices from './pages/CarServices'
import RtoWorks from './pages/RtoWorks'
import Dealers from './pages/Dealers'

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
        <Route path="customers" element={<Customers />} />
        <Route path="rto" element={<RtoWorks />} />
        <Route path="dealers" element={<Dealers />} />
        <Route path="car-logs" element={<CarLogs />} />
        <Route path="services" element={<CarServices />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}