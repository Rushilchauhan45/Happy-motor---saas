import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export default function Dashboard() {
  const [carCount, setCarCount] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      const { count, error } = await supabase
        .from('cars')
        .select('*', { count: 'exact', head: true })
      if (error) setError(error.message)
      else setCarCount(count)
    }
    load()
  }, [])

  return (
    <div>
      <h2>Dashboard</h2>
      <p className="muted">Welcome, Kaushalbhai 👋</p>
      <div className="card">
        <strong>Database connection</strong>
        {error && <p className="error">Error: {error}</p>}
        {!error && carCount === null && <p>Checking...</p>}
        {!error && carCount !== null && <p>✅ Connected. Cars in database: {carCount}</p>}
      </div>
    </div>
  )
}