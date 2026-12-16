import { supabase } from './supabase'
import { today } from './format'

// [table name, columns used to keep a stable order]
const TABLES = [
  ['customers', ['id']],
  ['customer_licenses', ['customer_id', 'license_type_id']],
  ['car_logs', ['id']],
  ['car_services', ['id']],
  ['rto_works', ['id']],
  ['dealers', ['id']],
  ['cars', ['id']],
  ['license_types', ['id']],
]

// All rows, including deleted (archived) ones
const fetchTable = async (table, order) => {
  const all = []
  for (let from = 0; ; from += 1000) {
    let q = supabase.from(table).select('*')
    order.forEach((col) => { q = q.order(col) })
    const { data, error } = await q.range(from, from + 999)
    if (error) throw new Error(`${table}: ${error.message}`)
    all.push(...data)
    if (data.length < 1000) return all
  }
}

export async function downloadFullBackup() {
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()

  for (const [table, order] of TABLES) {
    const rows = await fetchTable(table, order)
    const ws = wb.addWorksheet(table)
    if (rows.length === 0) {
      ws.addRow(['No records'])
      continue
    }
    const cols = Object.keys(rows[0])
    ws.addRow(cols)
    rows.forEach((r) => ws.addRow(cols.map((c) => r[c])))
    ws.getRow(1).font = { bold: true }
    ws.columns.forEach((c) => { c.width = 18 })
  }

  const buf = await wb.xlsx.writeBuffer()
  const url = URL.createObjectURL(new Blob([buf]))
  const a = document.createElement('a')
  a.href = url
  a.download = `happy_motor_backup_${today()}.xlsx`
  a.click()
  URL.revokeObjectURL(url)
}