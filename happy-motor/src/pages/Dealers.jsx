import { useCallback, useEffect, useState } from 'react'
import { Plus, Search, FileDown, FileSpreadsheet, Pencil, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import Modal from '../components/Modal'
import Pagination from '../components/Pagination'
import { usePagedData } from '../lib/usePagedData'
import { exportTablePdf, exportTableExcel } from '../lib/exporters'

const HEAD = ['ID', 'Name', 'Mobile']
const toExportRows = (list) => list.map((r) => [r.id, r.name, r.mobile || ''])

export default function Dealers() {
  const [qInput, setQInput] = useState('')
  const [q, setQ] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    const t = setTimeout(() => setQ(qInput.trim()), 300)
    return () => clearTimeout(t)
  }, [qInput])

  const build = useCallback((cols, opts) => {
    let qy = supabase.from('dealers').select(cols, opts)
      .eq('is_deleted', false)
      .order('id', { ascending: true })
    const s = q.replace(/[,()%*]/g, '')
    if (s) qy = qy.or(`name.ilike.%${s}%,mobile.ilike.%${s}%`)
    return qy
  }, [q])

  const { rows, count, loading, error, page, setPage, reload, afterSave, exportAll } =
    usePagedData({ build, select: '*' })

  const doExport = async (kind) => {
    setBusy(true)
    setActionError('')
    try {
      const rowsAll = toExportRows(await exportAll())
      const label = `Total dealers: ${rowsAll.length}`
      if (kind === 'pdf') exportTablePdf({ title: 'Car Dealers', label, head: HEAD, rows: rowsAll, filename: 'dealers' })
      else await exportTableExcel({ sheet: 'Dealers', head: HEAD, rows: rowsAll, filename: 'dealers' })
    } catch (e) {
      setActionError(e.message)
    }
    setBusy(false)
  }

  const remove = async (r) => {
    if (!window.confirm(`Delete dealer ${r.name}?\n\nThe record will be archived and its ID will never be reused.`)) return
    const { error } = await supabase.from('dealers').update({ is_deleted: true }).eq('id', r.id)
    if (error) alert(error.message)
    else reload()
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Car Dealers</h2>
          <p className="muted">{count} dealers</p>
        </div>
        <button className="btn btn-sm" onClick={() => { setEditing(null); setShowForm(true) }}>
          <Plus size={18} /> Add Dealer
        </button>
      </div>

      <div className="toolbar">
        <div className="search">
          <Search size={18} />
          <input placeholder="Search by name or mobile" value={qInput}
            onChange={(e) => setQInput(e.target.value)} />
        </div>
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
            <tr><th>ID</th><th>Name</th><th>Mobile</th><th></th></tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={4}>Loading...</td></tr>}
            {!loading && rows.length === 0 && <tr><td colSpan={4}>No dealers found.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td><b>{r.id}</b></td>
                <td>{r.name}</td>
                <td>{r.mobile}</td>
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
        <Modal title={editing ? `Edit Dealer #${editing.id}` : 'New Dealer'} onClose={() => setShowForm(false)}>
          <DealerForm dealer={editing} onClose={() => setShowForm(false)}
            onSaved={() => { setShowForm(false); afterSave(!editing) }} />
        </Modal>
      )}
    </div>
  )
}

function DealerForm({ dealer, onClose, onSaved }) {
  const [f, setF] = useState(() => ({ name: dealer?.name || '', mobile: dealer?.mobile || '' }))
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (!f.name.trim()) return setErr('Please enter the dealer name.')
    if (!/^\d{10}$/.test(f.mobile)) return setErr('Mobile number must be exactly 10 digits.')
    setBusy(true)
    const payload = { name: f.name.trim(), mobile: f.mobile }
    const { error } = dealer
      ? await supabase.from('dealers').update(payload).eq('id', dealer.id)
      : await supabase.from('dealers').insert(payload)
    setBusy(false)
    if (error) {
      setErr(error.code === '23505' ? 'A dealer with this mobile number already exists.' : error.message)
    } else onSaved()
  }

  return (
    <form onSubmit={submit}>
      <label>Dealer Name</label>
      <input value={f.name} onChange={(e) => setF((p) => ({ ...p, name: e.target.value }))} required />

      <label>Mobile Number</label>
      <input value={f.mobile} inputMode="numeric" maxLength={10}
        onChange={(e) => setF((p) => ({ ...p, mobile: e.target.value.replace(/\D/g, '') }))} required />

      {err && <div className="error">{err}</div>}

      <div className="modal-actions">
        <button type="button" className="btn btn-sm btn-outline" onClick={onClose}>Cancel</button>
        <button className="btn btn-sm" disabled={busy}>{busy ? 'Saving...' : 'Save Dealer'}</button>
      </div>
    </form>
  )
}