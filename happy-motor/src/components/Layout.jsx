import { NavLink, Outlet } from 'react-router-dom'
import { LayoutDashboard, Users, Car, FileText, Wrench, Handshake, LogOut } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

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

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand"><Car size={24} /> <span>Happy Motor</span></div>
        <nav>
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'}
              className={({ isActive }) => (isActive ? 'nav active' : 'nav')}>
              <Icon size={20} /> <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <button className="nav logout" onClick={logout}>
          <LogOut size={20} /> <span>Logout</span>
        </button>
      </aside>
      <main className="content"><Outlet /></main>
    </div>
  )
}