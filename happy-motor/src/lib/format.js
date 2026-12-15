export const fmtMoney = (n) => '₹' + Number(n || 0).toLocaleString('en-IN')

export const fmtDate = (d) => {
  if (!d) return ''
  const [y, m, day] = d.split('-')
  return `${day}-${m}-${y}`
}

// Local (India) date, UTC nahi
export const today = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}