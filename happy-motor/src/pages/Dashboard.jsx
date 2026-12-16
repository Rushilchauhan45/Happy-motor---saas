import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from 'recharts'
import { supabase } from '../lib/supabase'
import { fmtMoney, today } from '../lib/format'

// Supabase returns max 1000 rows per request, so read in batches
const fetchAll = async (table, cols) => {
  const all = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select(cols)
      .eq('is_deleted', false).order('id').range(from, from + 999)
    if (error) throw error
    all.push(...data)
    if (data.length < 1000) return all
  }
}

const sum = (list, key) => list.reduce((s, r) => s + Number(r[key] || 0), 0)
const inPeriod = (list, key, prefix) => list.filter((r) => r[key]?.startsWith(prefix))
const COLORS = ['#009fa5', '#042858', '#f2a33a', '#d93a3a', '#7a68c9', '#3c9d5d']

// Keys like 2026-12 (months) or 2026-12-16 (days), built from the local date
const pad = (n) => String(n).padStart(2, '0')
const lastMonths = (n) => {
  const [y, m] = today().split('-').map(Number)
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(y, m - n + i, 1)
    return { key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, label: d.toLocaleString('en-IN', { month: 'short' }) }
  })
}
const lastDays = (n) => {
  const [y, m, day] = today().split('-').map(Number)
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(y, m - 1, day - n + 1 + i)
    return { key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, label: `${d.getDate()}/${d.getMonth() + 1}` }
  })
}

const change = (now, before) => {
  if (!before) return 'No data last month'
  const p = Math.round(((now - before) / before) * 100)
  return `${p >= 0 ? '▲' : '▼'} ${Math.abs(p)}% vs last month`
}

export default function Dashboard() {
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const [updated, setUpdated] = useState('')

  const load = useCallback(async () => {
    try {
      const [customers, logs, services, rto] = await Promise.all([
        fetchAll('customers', 'joined_on, total_payment, cars(name)'),
        fetchAll('car_logs', 'log_date, total_km, training_count'),
        fetchAll('car_services', 'service_date, charges'),
        fetchAll('rto_works', 'work_date, amount, payment_status'),
      ])
      setD({ customers, logs, services, rto })
      setError('')
      setUpdated(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }))
    } catch (e) {
      setError(e.message)
    }
  }, [])

  // Refresh on open, every minute, and when the tab is opened again
  useEffect(() => {
    const first = setTimeout(load, 0)
    const timer = setInterval(load, 60000)
    window.addEventListener('focus', load)
    return () => {
      clearTimeout(first)
      clearInterval(timer)
      window.removeEventListener('focus', load)
    }
  }, [load])

  if (!d) return <div><h2>Dashboard</h2>{error ? <div className="error">Error: {error}</div> : <p>Loading...</p>}</div>

  const months = lastMonths(6)
  const monthly = months.map(({ key, label }) => {
    const c = inPeriod(d.customers, 'joined_on', key)
    const r = inPeriod(d.rto, 'work_date', key)
    return {
      label,
      customers: c.length,
      course: sum(c, 'total_payment'),
      rto: sum(r, 'amount'),
      service: sum(inPeriod(d.services, 'service_date', key), 'charges'),
    }
  })
  const cur = monthly[5]
  const prev = monthly[4]

  const daily = lastDays(14).map(({ key, label }) => {
    const l = inPeriod(d.logs, 'log_date', key)
    return { label, trainings: sum(l, 'training_count'), km: sum(l, 'total_km') }
  })

  const carMap = {}
  d.customers.forEach((c) => {
    const name = c.cars?.name || 'Unknown'
    carMap[name] = (carMap[name] || 0) + 1
  })
  const carData = Object.entries(carMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)

  const pending = d.rto.filter((r) => r.payment_status === 'Remain')

  const cards = [
    { to: '/customers', title: 'New Customers', value: cur.customers, note: change(cur.customers, prev.customers) },
    { to: '/customers', title: 'Course Fees Billed', value: fmtMoney(cur.course), note: change(cur.course, prev.course) },
    { to: '/rto', title: 'RTO Work Value', value: fmtMoney(cur.rto), note: change(cur.rto, prev.rto) },
    { to: '/services', title: 'Car Service Cost', value: fmtMoney(cur.service), note: change(cur.service, prev.service) },
    { to: '/rto', title: 'RTO Pending', value: fmtMoney(sum(pending, 'amount')), note: `${pending.length} payments remaining` },
    { to: '/car-logs', title: 'Trainings Today', value: daily[13].trainings, note: `${daily[13].km.toLocaleString('en-IN')} km today` },
  ]

  const chart = (title, child) => (
    <div className="card">
      <h3>{title}</h3>
      <ResponsiveContainer width="100%" height={260}>{child}</ResponsiveContainer>
    </div>
  )

  return (
    <div>
      <h2>Dashboard</h2>
      <p className="muted">This month so far | Last updated {updated}</p>
      {error && <div className="error">Could not refresh: {error}</div>}

      <div className="stats">
        {cards.map((c) => (
          <Link key={c.title} to={c.to} className="card stat">
            <span>{c.title}</span><b>{c.value}</b><small>{c.note}</small>
          </Link>
        ))}
      </div>

      <div className="charts">
        {chart('Business: last 6 months',
          <BarChart data={monthly}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" /><YAxis width={55} />
            <Tooltip formatter={(v) => fmtMoney(v)} /><Legend />
            <Bar dataKey="course" name="Course fees" fill="#009fa5" />
            <Bar dataKey="rto" name="RTO work" fill="#042858" />
            <Bar dataKey="service" name="Service cost" fill="#d93a3a" />
          </BarChart>)}

        {chart('New customers per month',
          <BarChart data={monthly}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" /><YAxis width={35} allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="customers" name="Customers" fill="#009fa5" />
          </BarChart>)}

        {chart('Trainings: last 14 days',
          <LineChart data={daily}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" /><YAxis width={35} allowDecimals={false} />
            <Tooltip />
            <Line type="monotone" dataKey="trainings" name="Trainings" stroke="#009fa5" strokeWidth={3} />
          </LineChart>)}

        {chart('Most chosen cars (all time)',
          <PieChart>
            <Pie data={carData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90}>
              {carData.map((c, i) => <Cell key={c.name} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip /><Legend />
          </PieChart>)}
      </div>
    </div>
  )
}