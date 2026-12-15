import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { fmtDate } from './format'

const HEAD = ['ID', 'Date', 'Name', 'Mobile', 'Address', 'Car', 'Days',
  'Licenses', 'Payment', 'Course Fee', 'License Fee', 'Total']

const licNames = (r) =>
  (r.customer_licenses || []).map((l) => l.license_types?.name).filter(Boolean).join(', ')

const toRows = (list) =>
  list.map((r) => [
    r.customer_code, fmtDate(r.joined_on), r.name, r.mobile, r.address || '',
    r.cars?.name || '', r.duration_days, licNames(r) || '-', r.payment_method,
    Number(r.course_fee), Number(r.license_total), Number(r.total_payment),
  ])

const stamp = () => new Date().toISOString().slice(0, 10)

export function exportCustomersPdf(list, label) {
  const doc = new jsPDF({ orientation: 'landscape' })
  const sum = list.reduce((s, r) => s + Number(r.total_payment), 0)
  doc.setFontSize(16)
  doc.text('Happy Motor Driving School - Customers', 14, 14)
  doc.setFontSize(10)
  doc.text(`${label} | Records: ${list.length} | Total: Rs ${sum.toLocaleString('en-IN')}`, 14, 21)
  autoTable(doc, {
    head: [HEAD],
    body: toRows(list).map((r) => r.map((v, i) => (i >= 9 ? Number(v).toLocaleString('en-IN') : v))),
    startY: 26,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [47, 91, 234] },
  })
  doc.save(`customers_${stamp()}.pdf`)
}

export async function exportCustomersExcel(list) {
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('Customers')
  ws.addRow(HEAD)
  toRows(list).forEach((r) => ws.addRow(r))
  ws.getRow(1).font = { bold: true }
  ws.columns.forEach((c, i) => { c.width = [10, 12, 22, 14, 30, 14, 7, 18, 12, 12, 12, 12][i] })
  const buf = await wb.xlsx.writeBuffer()
  const url = URL.createObjectURL(new Blob([buf]))
  const a = document.createElement('a')
  a.href = url
  a.download = `customers_${stamp()}.xlsx`
  a.click()
  URL.revokeObjectURL(url)
}

export function exportTablePdf({ title, label, head, rows, filename }) {
  const doc = new jsPDF()
  doc.setFontSize(16)
  doc.text(`Happy Motor Driving School - ${title}`, 14, 14)
  doc.setFontSize(10)
  doc.text(label, 14, 21)
  autoTable(doc, {
    head: [head],
    body: rows,
    startY: 26,
    styles: { fontSize: 9 },
    headStyles: { fillColor: [47, 91, 234] },
  })
  doc.save(`${filename}_${stamp()}.pdf`)
}

export async function exportTableExcel({ sheet, head, rows, filename }) {
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet(sheet)
  ws.addRow(head)
  rows.forEach((r) => ws.addRow(r))
  ws.getRow(1).font = { bold: true }
  ws.columns.forEach((c) => { c.width = 18 })
  const buf = await wb.xlsx.writeBuffer()
  const url = URL.createObjectURL(new Blob([buf]))
  const a = document.createElement('a')
  a.href = url
  a.download = `${filename}_${stamp()}.xlsx`
  a.click()
  URL.revokeObjectURL(url)
}