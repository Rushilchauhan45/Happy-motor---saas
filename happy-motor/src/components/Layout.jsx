import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { LayoutDashboard, Users, Car, FileText, Wrench, Handshake, LogOut, DatabaseBackup } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { downloadFullBackup } from '../lib/backup'
import happyMotorLogo from '../assets/happy-motor-logo.png'

const links = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/car-logs', label: 'Cars Daily', icon: Car },
  { to: '/rto', label: 'RTO Work', icon: FileText },
  { to: '/services', label: 'Car Service', icon: Wrench },
  { to: '/dealers', label: 'Dealers', icon: Handshake },
]

export default function Layout() {
  const { logout } = useAuth()
  const [backingUp, setBackingUp] = useState(false)

  const backup = async () => {
    setBackingUp(true)
    try {
      await downloadFullBackup()
    } catch (e) {
      alert(`Backup failed. ${e.message}`)
    }
    setBackingUp(false)
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <img className="brand-logo" src={happyMotorLogo} alt="Happy Motor Driving School" />
        </div>
        <nav>
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'}
              className={({ isActive }) => (isActive ? 'nav active' : 'nav')}>
              <Icon size={20} /> <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <button className="nav logout" onClick={backup} disabled={backingUp}>
            <DatabaseBackup size={20} /> <span>{backingUp ? 'Preparing...' : 'Full Backup'}</span>
          </button>
          <button className="nav logout" onClick={logout}>
            <LogOut size={20} /> <span>Logout</span>
          </button>
          <p className="copyright">
            <span>© 2026 Happy Motor Driving School</span>
            <span>All rights reserved.</span>
            <span className="developed-by">Developed by <a href="https://pixoragraphic.me" target="_blank" rel="noopener noreferrer">Pixora Graphics</a></span>
             </p>
        </div>
      </aside>
      <main className="content"><Outlet /></main>
    </div>
  )
}