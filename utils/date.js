function pad(value) {
  return String(value).padStart(2, '0')
}

function formatDate(date) {
  const value = date instanceof Date ? date : new Date(date)
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`
}

function today() {
  return formatDate(new Date())
}

function currentMonth() {
  const date = new Date()
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
}

function addMonths(dateText, months) {
  const date = new Date(`${dateText}T00:00:00`)
  const day = date.getDate()
  date.setDate(1)
  date.setMonth(date.getMonth() + Number(months || 0))
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  date.setDate(Math.min(day, lastDay))
  return formatDate(date)
}

function daysBetween(start, end) {
  const startDate = new Date(`${start}T00:00:00`)
  const endDate = new Date(`${end}T00:00:00`)
  return Math.ceil((endDate.getTime() - startDate.getTime()) / 86400000)
}

module.exports = {
  formatDate,
  today,
  currentMonth,
  addMonths,
  daysBetween
}
