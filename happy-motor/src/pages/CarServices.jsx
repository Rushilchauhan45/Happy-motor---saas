import { useCallback, useEffect, useState } from 'react'
import { Plus, FileDown, FileSpreadsheet, Pencil, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import Modal from '../components/Modal'
import Pagination from '../components/Pagination'
import { usePagedData } from '../lib/usePagedData'
import { exportTablePdf, exportTableExcel } from '../lib/exporters'
import { fmtDate, fmtMoney, today } from '../lib/format'

const HEAD = ['ID', 'Date', 'Car', 'Service Note', 'Charges']
const SELECT = '*, cars(name)'

const toExportRows = (list) =>
  list.map((r) => [r.id, fmtDate(r.service_date), r.cars?.name, r.service_note || '', Number(r.charges)])

export default function CarServices() {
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
    let qy = supabase.from('car_services').select(cols, opts)
      .eq('is_deleted', false)
      .order('id', { ascending: true })
    if (from) qy = qy.gte('service_date', from)
    if (to) qy = qy.lte('service_date', to)
    if (carFilter) qy = qy.eq('car_id', carFilter)
    return qy
  }, [carFilter, from, to])

  const { rows, count, totals, loading, error, page, setPage, reload, afterSave, exportAll } =
    usePagedData({ build, select: SELECT, totalsSelect: 'charges' })

  const total = totals.reduce((s, r) => s + Number(r.charges), 0)
  const carName = cars.find((c) => String(c.id) === String(carFilter))?.name || 'All cars'
  const label = `${carName} | ${from ? fmtDate(from) : 'Start'} to ${to ? fmtDate(to) : 'Today'} | Total: Rs ${total.toLocaleString('en-IN')}`

  const doExport = async (kind) => {
    setBusy(true)
    setActionError('')
    try {
      const rowsAll = toExportRows(await exportAll())
      if (kind === 'pdf') exportTablePdf({ title: 'Car Service', label, head: HEAD, rows: rowsAll, filename: 'car_service' })
      else await exportTableExcel({ sheet: 'Car Service', head: HEAD, rows: rowsAll, filename: 'car_service' })
    } catch (e) {
      setActionError(e.message)
    }
    setBusy(false)
  }

  const remove = async (r) => {
    if (!window.confirm(`Delete service entry #${r.id} for ${r.cars?.name}?\n\nThe record will be archived and its ID will never be reused.`)) return
    const { error } = await supabase.from('car_services').update({ is_deleted: true }).eq('id', r.id)
    if (error) alert(error.message)
    else reload()
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Car Service</h2>
          <p className="muted">{count} services | Total {fmtMoney(total)}</p>
        </div>
        <button className="btn btn-sm" onClick={() => { setEditing(null); setShowForm(true) }}>
          <Plus size={18} /> Add Service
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
            <tr><th>ID</th><th>Date</th><th>Car</th><th>Service Note</th><th>Charges</th><th></th></tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={6}>Loading...</td></tr>}
            {!loading && rows.length === 0 && <tr><td colSpan={6}>No service records found.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td><b>{r.id}</b></td>
                <td>{fmtDate(r.service_date)}</td>
                <td>{r.cars?.name}</td>
                <td className="note-cell">{r.service_note}</td>
                <td><b>{fmtMoney(r.charges)}</b></td>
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
        <Modal title={editing ? `Edit Service #${editing.id}` : 'New Service Entry'} onClose={() => setShowForm(false)}>
          <ServiceForm service={editing} cars={cars} onClose={() => setShowForm(false)}
            onSaved={() => { setShowForm(false); afterSave(!editing) }} />
        </Modal>
      )}
    </div>
  )
}

function ServiceForm({ service, cars, onClose, onSaved }) {
  const [f, setF] = useState(() => ({
    car_id: service?.car_id || '',
    service_date: service?.service_date || today(),
    service_note: service?.service_note || '',
    charges: service?.charges ?? '',
  }))
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (!f.car_id) return setErr('Please select a car.')
    if (!f.service_note.trim()) return setErr('Please enter the service note.')
    if (f.charges === '' || Number(f.charges) < 0) return setErr('Please enter valid charges.')
    setBusy(true)
    const payload = {
      car_id: Number(f.car_id), service_date: f.service_date,
      service_note: f.service_note.trim(), charges: Number(f.charges),
    }
    const { error } = service
      ? await supabase.from('car_services').update(payload).eq('id', service.id)
      : await supabase.from('car_services').insert(payload)
    setBusy(false)
    if (error) setErr(error.message)
    else onSaved()
  }

  return (
    <form onSubmit={submit}>
      <div className="grid2">
        <div>
          <label>Car Type</label>
          <select value={f.car_id} onChange={(e) => set('car_id', e.target.value)} required>
            <option value="">Select car</option>
            {cars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label>Service Date</label>
          <input type="date" value={f.service_date} onChange={(e) => set('service_date', e.target.value)} required />
        </div>
      </div>

      <label>Service Note</label>
      <textarea rows={3} value={f.service_note} onChange={(e) => set('service_note', e.target.value)}
        placeholder="e.g. Oil change, brake pads replaced" required />

      <label>Charges (₹)</label>
      <input type="number" min="0" step="0.01" value={f.charges} onChange={(e) => set('charges', e.target.value)} required />

      {err && <div className="error">{err}</div>}

      <div className="modal-actions">
        <button type="button" className="btn btn-sm btn-outline" onClick={onClose}>Cancel</button>
        <button className="btn btn-sm" disabled={busy}>{busy ? 'Saving...' : 'Save Service'}</button>
      </div>
    </form>
  )
}