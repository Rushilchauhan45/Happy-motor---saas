import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { LogIn } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import happyMotorLogo from '../assets/happy-motor-logo.png'

export default function Login() {
  const { session, login } = useAuth()
  const [adminId, setAdminId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (session) return <Navigate to="/" replace />

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    const err = await login(adminId, password)
    setBusy(false)
    if (err) setError('Invalid Admin ID or Password.')
  }

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={handleSubmit}>
        <img className="login-logo" src={happyMotorLogo} alt="Happy Motor Driving School" />
        <h1>Happy Motor</h1>
        <p className="muted">Driving School Management</p>

        <label>Admin ID</label>
        <input value={adminId} onChange={(e) => setAdminId(e.target.value)}
          placeholder="admin" autoComplete="username" required />

        <label>Password</label>
        <input type="password" value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••" autoComplete="current-password" required />

        {error && <div className="error">{error}</div>}

        <button className="btn" disabled={busy}>
          <LogIn size={18} /> {busy ? 'Logging in...' : 'Login'}
        </button>
      </form>
    </div>
  )
}
