import { useState } from 'react'
import { X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { fmtMoney, today } from '../lib/format'

const PAYMENT_METHODS = ['Cash', 'UPI', 'Bank Transfer']

export default function CustomerForm({ customer, cars, licenseTypes, onClose, onSaved }) {
  const [f, setF] = useState(() => ({
    joined_on: customer?.joined_on || today(),
    car_id: customer?.car_id || '',
    duration_days: customer?.duration_days || 15,
    name: customer?.name || '',
    address: customer?.address || '',
    mobile: customer?.mobile || '',
    payment_method: customer?.payment_method || 'Cash',
  }))
  // { licenseTypeId: "charge" } - only selected licenses are present
  const [lic, setLic] = useState(() => {
    const o = {}
    customer?.customer_licenses?.forEach((l) => { o[l.license_type_id] = String(l.charge) })
    return o
  })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))

  const car = cars.find((c) => String(c.id) === String(f.car_id))
  const courseFee = car ? Number(f.duration_days === 15 ? car.fee_15 : car.fee_30) : 0
  const licTotal = Object.values(lic).reduce((s, v) => s + (Number(v) || 0), 0)
  const total = courseFee + licTotal

  const toggleLic = (t) => {
    setLic((p) => {
      const n = { ...p }
      if (t.id in n) delete n[t.id]
      else n[t.id] = ''
      return n
    })
  }

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (!f.name.trim()) return setErr('Please enter the customer name.')
    if (!f.car_id) return setErr('Please select a car type.')
    if (!/^\d{10}$/.test(f.mobile.trim())) return setErr('Mobile number must be exactly 10 digits.')
    const missing = licenseTypes.find((t) => t.id in lic && (lic[t.id] === '' || Number(lic[t.id]) < 0))
    if (missing) return setErr(`Please enter the charges for ${missing.name}.`)
    setBusy(true)
    const { error } = await supabase.rpc('save_customer', {
      p_id: customer?.id ?? null,
      p_joined_on: f.joined_on,
      p_car_id: Number(f.car_id),
      p_duration: Number(f.duration_days),
      p_name: f.name,
      p_address: f.address,
      p_mobile: f.mobile,
      p_payment_method: f.payment_method,
      p_licenses: Object.entries(lic).map(([id, charge]) => ({
        license_type_id: Number(id),
        charge: Number(charge) || 0,
      })),
    })
    setBusy(false)
    if (error) setErr(error.message)
    else onSaved()
  }

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={submit}>
        <div className="modal-head">
          <h3>{customer ? `Edit Customer ${customer.customer_code}` : 'New Customer'}</h3>
          <button type="button" className="icon-btn" onClick={onClose}><X size={20} /></button>
        </div>

        <div className="grid2">
          <div>
            <label>Date of Joining</label>
            <input type="date" value={f.joined_on} onChange={(e) => set('joined_on', e.target.value)} required />
          </div>
          <div>
            <label>Customer Name</label>
            <input value={f.name} onChange={(e) => set('name', e.target.value)} required />
          </div>
          <div>
            <label>Mobile Number</label>
            <input value={f.mobile} inputMode="numeric" maxLength={10}
              onChange={(e) => set('mobile', e.target.value.replace(/\D/g, ''))} required />
          </div>
          <div>
            <label>Payment Method</label>
            <select value={f.payment_method} onChange={(e) => set('payment_method', e.target.value)}>
              {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <label>Car Type</label>
            <select value={f.car_id} onChange={(e) => set('car_id', e.target.value)} required>
              <option value="">Select car</option>
              {cars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label>Duration</label>
            <select value={f.duration_days} onChange={(e) => set('duration_days', Number(e.target.value))}>
              <option value={15}>15 Days</option>
              <option value={30}>30 Days</option>
            </select>
          </div>
        </div>

        <label>Address</label>
        <textarea rows={2} value={f.address} onChange={(e) => set('address', e.target.value)} />

        <label>License (optional)</label>
        <div className="lic-list">
          {licenseTypes.map((t) => (
            <div key={t.id} className="lic-row">
              <label className="check">
                <input type="checkbox" checked={t.id in lic} onChange={() => toggleLic(t)} />
                {t.name}
              </label>
              {t.id in lic && (
                <input className="lic-amt" type="number" min="0" placeholder="Charges (₹)"
                  value={lic[t.id]} onChange={(e) => setLic((p) => ({ ...p, [t.id]: e.target.value }))} />
              )}
            </div>
          ))}
        </div>

        <div className="total-box">
          <div><span>Course fee</span><b>{fmtMoney(courseFee)}</b></div>
          <div><span>License charges</span><b>{fmtMoney(licTotal)}</b></div>
          <div className="grand"><span>Total Payment</span><b>{fmtMoney(total)}</b></div>
        </div>

        {err && <div className="error">{err}</div>}

        <div className="modal-actions">
          <button type="button" className="btn btn-sm btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-sm" disabled={busy}>{busy ? 'Saving...' : 'Save Customer'}</button>
        </div>
      </form>
    </div>
  )
}