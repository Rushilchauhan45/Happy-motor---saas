import { useCallback, useEffect, useState } from 'react'
import { Plus, Search, FileDown, FileSpreadsheet, Pencil, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import CustomerForm from '../components/CustomerForm'
import Pagination from '../components/Pagination'
import { usePagedData } from '../lib/usePagedData'
import { exportCustomersPdf, exportCustomersExcel } from '../lib/exporters'
import { fmtDate, fmtMoney } from '../lib/format'

const SELECT = '*, cars(name), customer_licenses(charge, license_type_id, license_types(name))'

export default function Customers() {
  const [cars, setCars] = useState([])
  const [licenseTypes, setLicenseTypes] = useState([])
  const [qInput, setQInput] = useState('')
  const [q, setQ] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    const init = async () => {
      const [c, l] = await Promise.all([
        supabase.from('cars').select('*').eq('is_active', true).order('id'),
        supabase.from('license_types').select('*').eq('is_active', true).order('id'),
      ])
      if (c.data) setCars(c.data)
      if (l.data) setLicenseTypes(l.data)
    }
    init()
  }, [])

  // Search runs 0.3s after the user stops typing
  useEffect(() => {
    const t = setTimeout(() => setQ(qInput.trim()), 300)
    return () => clearTimeout(t)
  }, [qInput])

  const build = useCallback((cols, opts) => {
    let qy = supabase.from('customers').select(cols, opts)
      .eq('is_deleted', false)
      .order('id', { ascending: true })
    const s = q.replace(/[,()%*]/g, '')
    if (s) qy = qy.or(`name.ilike.%${s}%,mobile.ilike.%${s}%,customer_code.ilike.%${s}%`)
    if (from) qy = qy.gte('joined_on', from)
    if (to) qy = qy.lte('joined_on', to)
    return qy
  }, [q, from, to])

  const { rows, count, totals, loading, error, page, setPage, reload, afterSave, exportAll } =
    usePagedData({ build, select: SELECT, totalsSelect: 'total_payment' })

  const grandTotal = totals.reduce((s, r) => s + Number(r.total_payment), 0)
  const licNames = (r) =>
    r.customer_licenses.map((l) => l.license_types?.name).filter(Boolean).join(', ')
  const label = from || to
    ? `Period: ${from ? fmtDate(from) : 'Start'} to ${to ? fmtDate(to) : 'Today'}`
    : 'All records'

  const doExport = async (kind) => {
    setBusy(true)
    setActionError('')
    try {
      const all = await exportAll()
      if (kind === 'pdf') exportCustomersPdf(all, label)
      else await exportCustomersExcel(all)
    } catch (e) {
      setActionError(e.message)
    }
    setBusy(false)
  }

  const remove = async (r) => {
    if (!window.confirm(`Delete ${r.customer_code} - ${r.name}?\n\nThe record will be archived and its ID will never be reused.`)) return
    const { error } = await supabase.from('customers').update({ is_deleted: true }).eq('id', r.id)
    if (error) alert(error.message)
    else reload()
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Customers</h2>
          <p className="muted">{count} records | Total {fmtMoney(grandTotal)}</p>
        </div>
        <button className="btn btn-sm" onClick={() => { setEditing(null); setShowForm(true) }}>
          <Plus size={18} /> Add Customer
        </button>
      </div>

      <div className="toolbar">
        <div className="search">
          <Search size={18} />
          <input placeholder="Search by name, mobile or ID" value={qInput}
            onChange={(e) => setQInput(e.target.value)} />
        </div>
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
              <th>ID</th><th>Date</th><th>Name</th><th>Mobile</th><th>Car</th>
              <th>Days</th><th>Licenses</th><th>Payment</th><th>Total</th><th></th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={10}>Loading...</td></tr>}
            {!loading && rows.length === 0 && <tr><td colSpan={10}>No customers found.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td><b>{r.customer_code}</b></td>
                <td>{fmtDate(r.joined_on)}</td>
                <td>{r.name}</td>
                <td>{r.mobile}</td>
                <td>{r.cars?.name}</td>
                <td>{r.duration_days}</td>
                <td>{licNames(r) || '-'}</td>
                <td>{r.payment_method}</td>
                <td><b>{fmtMoney(r.total_payment)}</b></td>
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
        <CustomerForm customer={editing} cars={cars} licenseTypes={licenseTypes}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); afterSave(!editing) }} />
      )}
    </div>
  )
}