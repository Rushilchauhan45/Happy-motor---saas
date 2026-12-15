import { useCallback, useEffect, useState } from 'react'
import { Plus, FileDown, FileSpreadsheet, Pencil, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import Modal from '../components/Modal'
import Pagination from '../components/Pagination'
import { usePagedData } from '../lib/usePagedData'
import { exportTablePdf, exportTableExcel } from '../lib/exporters'
import { fmtDate, today } from '../lib/format'

const km = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 1 })
const HEAD = ['ID', 'Date', 'Car', 'Start Km', 'End Km', 'Total Km', 'Trainings', 'Avg Km']
const SELECT = '*, cars(name)'

const toExportRows = (list) =>
  list.map((r) => [
    r.id, fmtDate(r.log_date), r.cars?.name, Number(r.start_km), Number(r.end_km),
    Number(r.total_km), r.training_count, Number(r.avg_km),
  ])

export default function CarLogs() {
  const [cars, setCars] = useState([])
  const [carFilter, setCarFilter] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    const init = async () => {
      const { data } = await supabase.from('cars').select('id, name').eq('is_active', true).order('id')
      if (data) setCars(data)
    }
    init()
  }, [])

  const build = useCallback((cols, opts) => {
    let qy = supabase.from('car_logs').select(cols, opts)
      .eq('is_deleted', false)
      .order('id', { ascending: true })
    if (from) qy = qy.gte('log_date', from)
    if (to) qy = qy.lte('log_date', to)
    if (carFilter) qy = qy.eq('car_id', carFilter)
    return qy
  }, [carFilter, from, to])

  const { rows, count, totals, loading, error, page, setPage, reload, afterSave, exportAll } =
    usePagedData({ build, select: SELECT, totalsSelect: 'total_km, training_count' })

  const totalKm = totals.reduce((s, r) => s + Number(r.total_km), 0)
  const totalTrain = totals.reduce((s, r) => s + r.training_count, 0)
  const overallAvg = totalTrain > 0 ? totalKm / totalTrain : 0

  const carName = cars.find((c) => String(c.id) === String(carFilter))?.name || 'All cars'
  const label = `${carName} | ${from ? fmtDate(from) : 'Start'} to ${to ? fmtDate(to) : 'Today'} | Total Km: ${km(totalKm)}`

  const doExport = async (kind) => {
    setBusy(true)
    setActionError('')
    try {
      const rowsAll = toExportRows(await exportAll())
      if (kind === 'pdf') exportTablePdf({ title: 'Cars Daily Data', label, head: HEAD, rows: rowsAll, filename: 'cars_daily' })
      else await exportTableExcel({ sheet: 'Cars Daily', head: HEAD, rows: rowsAll, filename: 'cars_daily' })
    } catch (e) {
      setActionError(e.message)
    }
    setBusy(false)
  }

  const remove = async (r) => {
    if (!window.confirm(`Delete the entry for ${r.cars?.name} on ${fmtDate(r.log_date)}?\n\nThe record will be archived and its ID will never be reused.`)) return
    const { error } = await supabase.from('car_logs').update({ is_deleted: true }).eq('id', r.id)
    if (error) alert(error.message)
    else reload()
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Cars Daily Data</h2>
          <p className="muted">
            {count} entries | {km(totalKm)} km | {totalTrain} trainings | Avg {km(overallAvg)} km
          </p>
        </div>
        <button className="btn btn-sm" onClick={() => { setEditing(null); setShowForm(true) }}>
          <Plus size={18} /> Add Entry
        </button>
      </div>

      <div className="toolbar">
        <select value={carFilter} onChange={(e) => setCarFilter(e.target.value)}>
          <option value="">All cars</option>
          {cars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} title="From date" />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} title="To date" />
        <button className="btn btn-sm btn-outline" disabled={busy} onClick={() => doExport('pdf')}>
          <FileDown size={18} /> PDF
        </button>
        <button className="btn btn-sm btn-outline" disabled={busy} onClick={() => doExport('excel')}>
          <FileSpreadsheet size={18} /> Excel
        </button>
      </div>

      {(error || actionError) && <div className="error">Error: {error || actionError}</div>}

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th><th>Date</th><th>Car</th><th>Start Km</th><th>End Km</th>
              <th>Total Km</th><th>Trainings</th><th>Avg Km</th><th></th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={9}>Loading...</td></tr>}
            {!loading && rows.length === 0 && <tr><td colSpan={9}>No entries found.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td><b>{r.id}</b></td>
                <td>{fmtDate(r.log_date)}</td>
                <td>{r.cars?.name}</td>
                <td>{km(r.start_km)}</td>
                <td>{km(r.end_km)}</td>
                <td><b>{km(r.total_km)}</b></td>
                <td>{r.training_count}</td>
                <td>{km(r.avg_km)}</td>
                <td className="actions">
                  <button className="icon-btn" title="Edit" onClick={() => { setEditing(r); setShowForm(true) }}><Pencil size={17} /></button>
                  <button className="icon-btn danger" title="Delete" onClick={() => remove(r)}><Trash2 size={17} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination page={page} total={count} onPage={setPage} />

      {showForm && (
        <Modal title={editing ? `Edit Entry #${editing.id}` : 'New Daily Entry'} onClose={() => setShowForm(false)}>
          <CarLogForm log={editing} cars={cars} onClose={() => setShowForm(false)}
            onSaved={() => { setShowForm(false); afterSave(!editing) }} />
        </Modal>
      )}
    </div>
  )
}

function CarLogForm({ log, cars, onClose, onSaved }) {
  const [f, setF] = useState(() => ({
    car_id: log?.car_id || '',
    log_date: log?.log_date || today(),
    start_km: log?.start_km ?? '',
    end_km: log?.end_km ?? '',
    training_count: log?.training_count ?? '',
  }))
  const [hint, setHint] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))

  const pickCar = async (id) => {
    set('car_id', id)
    setHint('')
    if (log || !id) return
    const { data } = await supabase.from('car_logs')
      .select('end_km, log_date')
      .eq('car_id', id).eq('is_deleted', false)
      .order('log_date', { ascending: false }).order('id', { ascending: false })
      .limit(1)
    if (data?.length) {
      set('start_km', String(data[0].end_km))
      setHint(`Start Km was filled from the last entry (${fmtDate(data[0].log_date)}). You can edit it.`)
    }
  }

  const start = Number(f.start_km)
  const end = Number(f.end_km)
  const count = Number(f.training_count)
  const ready = f.start_km !== '' && f.end_km !== '' && end >= start
  const total = ready ? end - start : 0
  const avg = ready && count > 0 ? total / count : 0

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (!f.car_id) return setErr('Please select a car.')
    if (f.start_km === '' || f.end_km === '') return setErr('Please enter both Start Km and End Km.')
    if (end < start) return setErr('End Km cannot be less than Start Km.')
    if (f.training_count === '' || !Number.isInteger(count) || count < 0) {
      return setErr('Training count must be a whole number (0 or more).')
    }
    setBusy(true)
    const payload = {
      car_id: Number(f.car_id), log_date: f.log_date,
      start_km: start, end_km: end, training_count: count,
    }
    const { error } = log
      ? await supabase.from('car_logs').update(payload).eq('id', log.id)
      : await supabase.from('car_logs').insert(payload)
    setBusy(false)
    if (error) {
      setErr(error.code === '23505'
        ? 'An entry for this car and date already exists. Please edit the existing entry.'
        : error.message)
    } else onSaved()
  }

  return (
    <form onSubmit={submit}>
      <div className="grid2">
        <div>
          <label>Car Type</label>
          <select value={f.car_id} onChange={(e) => pickCar(e.target.value)} required>
            <option value="">Select car</option>
            {cars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label>Date</label>
          <input type="date" value={f.log_date} onChange={(e) => set('log_date', e.target.value)} required />
        </div>
        <div>
          <label>Start Km</label>
          <input type="number" min="0" step="0.1" value={f.start_km} onChange={(e) => set('start_km', e.target.value)} required />
        </div>
        <div>
          <label>End Km</label>
          <input type="number" min="0" step="0.1" value={f.end_km} onChange={(e) => set('end_km', e.target.value)} required />
        </div>
        <div>
          <label>Training Count</label>
          <input type="number" min="0" step="1" value={f.training_count} onChange={(e) => set('training_count', e.target.value)} required />
        </div>
      </div>
      {hint && <div className="hint">{hint}</div>}

      <div className="total-box">
        <div><span>Total Km</span><b>{km(total)}</b></div>
        <div className="grand"><span>Average Km per training</span><b>{km(avg)}</b></div>
      </div>

      {err && <div className="error">{err}</div>}

      <div className="modal-actions">
        <button type="button" className="btn btn-sm btn-outline" onClick={onClose}>Cancel</button>
        <button className="btn btn-sm" disabled={busy}>{busy ? 'Saving...' : 'Save Entry'}</button>
      </div>
    </form>
  )
}