import { useCallback, useEffect, useState } from 'react'
import { Plus, Search, FileDown, FileSpreadsheet, Pencil, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import Modal from '../components/Modal'
import Pagination from '../components/Pagination'
import { usePagedData } from '../lib/usePagedData'
import { exportTablePdf, exportTableExcel } from '../lib/exporters'
import { fmtDate, fmtMoney, today } from '../lib/format'

const HEAD = ['ID', 'Date', 'Client', 'Car Number', 'Work Note', 'Amount', 'Method', 'Status', 'Receipt']
const BUCKET = 'rto-receipts'
const MAX_BYTES = 5 * 1024 * 1024
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }

const toExportRows = (list) =>
  list.map((r) => [
    r.id, fmtDate(r.work_date), r.client_name, r.car_number || '-', r.work_note || '',
    Number(r.amount), r.payment_method || '-', r.payment_status, r.receipt_path ? 'Yes' : 'No',
  ])

export default function RtoWorks() {
  const [qInput, setQInput] = useState('')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    const t = setTimeout(() => setQ(qInput.trim()), 300)
    return () => clearTimeout(t)
  }, [qInput])

  const build = useCallback((cols, opts) => {
    let qy = supabase.from('rto_works').select(cols, opts)
      .eq('is_deleted', false)
      .order('id', { ascending: true })
    const s = q.replace(/[,()%*]/g, '')
    if (s) qy = qy.or(`client_name.ilike.%${s}%,car_number.ilike.%${s}%`)
    if (status) qy = qy.eq('payment_status', status)
    if (from) qy = qy.gte('work_date', from)
    if (to) qy = qy.lte('work_date', to)
    return qy
  }, [q, status, from, to])

  const { rows, count, totals, loading, error, page, setPage, reload, afterSave, exportAll } =
    usePagedData({ build, select: '*', totalsSelect: 'amount, payment_status' })

  const received = totals.filter((r) => r.payment_status === 'Completed').reduce((s, r) => s + Number(r.amount), 0)
  const pending = totals.filter((r) => r.payment_status === 'Remain').reduce((s, r) => s + Number(r.amount), 0)
  const label = `${status || 'All status'} | ${from ? fmtDate(from) : 'Start'} to ${to ? fmtDate(to) : 'Today'} | Received: Rs ${received.toLocaleString('en-IN')} | Pending: Rs ${pending.toLocaleString('en-IN')}`

  const doExport = async (kind) => {
    setBusy(true)
    setActionError('')
    try {
      const rowsAll = toExportRows(await exportAll())
      if (kind === 'pdf') exportTablePdf({ title: 'RTO Work', label, head: HEAD, rows: rowsAll, filename: 'rto_work' })
      else await exportTableExcel({ sheet: 'RTO Work', head: HEAD, rows: rowsAll, filename: 'rto_work' })
    } catch (e) {
      setActionError(e.message)
    }
    setBusy(false)
  }

  const viewReceipt = async (path) => {
    setActionError('')
    const w = window.open('', '_blank')
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 120)
    if (error || !data) {
      if (w) w.close()
      return setActionError('Could not open the receipt.')
    }
    if (w) w.location.href = data.signedUrl
    else setActionError('Please allow pop-ups in your browser to view receipts.')
  }

  const remove = async (r) => {
    if (!window.confirm(`Delete RTO work #${r.id} for ${r.client_name}?\n\nThe record will be archived and its ID will never be reused.`)) return
    const { error } = await supabase.from('rto_works').update({ is_deleted: true }).eq('id', r.id)
    if (error) alert(error.message)
    else reload()
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>RTO Work</h2>
          <p className="muted">{count} works | Received {fmtMoney(received)} | Pending {fmtMoney(pending)}</p>
        </div>
        <button className="btn btn-sm" onClick={() => { setEditing(null); setShowForm(true) }}>
          <Plus size={18} /> Add RTO Work
        </button>
      </div>

      <div className="toolbar">
        <div className="search">
          <Search size={18} />
          <input placeholder="Search by client or car number" value={qInput}
            onChange={(e) => setQInput(e.target.value)} />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All status</option>
          <option value="Completed">Completed</option>
          <option value="Remain">Remain</option>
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
              <th>ID</th><th>Date</th><th>Client</th><th>Car Number</th><th>Work Note</th>
              <th>Amount</th><th>Method</th><th>Status</th><th>Receipt</th><th></th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={10}>Loading...</td></tr>}
            {!loading && rows.length === 0 && <tr><td colSpan={10}>No RTO records found.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td><b>{r.id}</b></td>
                <td>{fmtDate(r.work_date)}</td>
                <td>{r.client_name}</td>
                <td>{r.car_number || '-'}</td>
                <td className="note-cell">{r.work_note}</td>
                <td><b>{fmtMoney(r.amount)}</b></td>
                <td>{r.payment_method || '-'}</td>
                <td>
                  <span className={`badge ${r.payment_status === 'Completed' ? 'ok' : 'warn'}`}>
                    {r.payment_status}
                  </span>
                </td>
                <td>
                  {r.receipt_path
                    ? <button className="link-btn" onClick={() => viewReceipt(r.receipt_path)}>View</button>
                    : '-'}
                </td>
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
        <Modal title={editing ? `Edit RTO Work #${editing.id}` : 'New RTO Work'} onClose={() => setShowForm(false)}>
          <RtoForm rto={editing} onClose={() => setShowForm(false)}
            onSaved={() => { setShowForm(false); afterSave(!editing) }} />
        </Modal>
      )}
    </div>
  )
}

function RtoForm({ rto, onClose, onSaved }) {
  const [f, setF] = useState(() => ({
    client_name: rto?.client_name || '',
    work_date: rto?.work_date || today(),
    car_number: rto?.car_number || '',
    work_note: rto?.work_note || '',
    amount: rto?.amount ?? '',
    payment_status: rto?.payment_status || 'Remain',
    payment_method: rto?.payment_method || '',
  }))
  const [file, setFile] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))

  const onFile = (e) => {
    const picked = e.target.files?.[0]
    setErr('')
    if (!picked) return setFile(null)
    if (!EXT[picked.type]) {
      e.target.value = ''
      return setErr('Receipt must be a JPG, PNG, WEBP image or a PDF file.')
    }
    if (picked.size > MAX_BYTES) {
      e.target.value = ''
      return setErr('Receipt file must be smaller than 5 MB.')
    }
    setFile(picked)
  }

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (!f.client_name.trim()) return setErr('Please enter the client name.')
    if (!f.work_note.trim()) return setErr('Please enter the work note.')
    if (f.amount === '' || Number(f.amount) < 0) return setErr('Please enter a valid amount.')
    if (f.payment_status === 'Completed' && !f.payment_method) {
      return setErr('Please select the payment method (UPI or Cash).')
    }
    setBusy(true)

    let receipt_path = rto?.receipt_path ?? null
    if (file) {
      const path = `${crypto.randomUUID()}.${EXT[file.type]}`
      const up = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type })
      if (up.error) {
        setBusy(false)
        return setErr(`Receipt upload failed: ${up.error.message}`)
      }
      receipt_path = path
    }

    const payload = {
      client_name: f.client_name.trim(),
      work_date: f.work_date,
      car_number: f.car_number.trim() || null,
      work_note: f.work_note.trim(),
      amount: Number(f.amount),
      payment_status: f.payment_status,
      payment_method: f.payment_status === 'Completed' ? f.payment_method : null,
      receipt_path,
    }
    const { error } = rto
      ? await supabase.from('rto_works').update(payload).eq('id', rto.id)
      : await supabase.from('rto_works').insert(payload)
    setBusy(false)
    if (error) setErr(error.message)
    else onSaved()
  }

  return (
    <form onSubmit={submit}>
      <div className="grid2">
        <div>
          <label>Client Name</label>
          <input value={f.client_name} onChange={(e) => set('client_name', e.target.value)} required />
        </div>
        <div>
          <label>Date</label>
          <input type="date" value={f.work_date} onChange={(e) => set('work_date', e.target.value)} required />
        </div>
        <div>
          <label>Car Number</label>
          <input value={f.car_number} placeholder="e.g. GJ18AB1234"
            onChange={(e) => set('car_number', e.target.value.toUpperCase().replace(/\s+/g, ''))} />
        </div>
        <div>
          <label>Amount (₹)</label>
          <input type="number" min="0" step="0.01" value={f.amount}
            onChange={(e) => set('amount', e.target.value)} required />
        </div>
        <div>
          <label>Payment Status</label>
          <select value={f.payment_status} onChange={(e) => set('payment_status', e.target.value)}>
            <option value="Remain">Remain</option>
            <option value="Completed">Completed</option>
          </select>
        </div>
        {f.payment_status === 'Completed' && (
          <div>
            <label>Payment Method</label>
            <select value={f.payment_method} onChange={(e) => set('payment_method', e.target.value)} required>
              <option value="">Select method</option>
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
            </select>
          </div>
        )}
      </div>

      <label>Work Note</label>
      <textarea rows={3} value={f.work_note} onChange={(e) => set('work_note', e.target.value)}
        placeholder="e.g. Driving licence renewal, RC transfer" required />

      <label>Receipt (optional, image or PDF, max 5 MB)</label>
      <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={onFile} />
      {rto?.receipt_path && !file && (
        <div className="hint">A receipt is already attached. Choose a new file only if you want to replace it.</div>
      )}

      {err && <div className="error">{err}</div>}

      <div className="modal-actions">
        <button type="button" className="btn btn-sm btn-outline" onClick={onClose}>Cancel</button>
        <button className="btn btn-sm" disabled={busy}>{busy ? 'Saving...' : 'Save RTO Work'}</button>
      </div>
    </form>
  )
}