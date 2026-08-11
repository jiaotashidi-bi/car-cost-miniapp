function formatDurationMinutes(value) {
  const minutes = Math.max(0, Math.round(Number(value) || 0))
  if (!minutes) return ''
  if (minutes < 60) return `${minutes}分钟`

  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  return remainingMinutes ? `${hours}小时${remainingMinutes}分钟` : `${hours}小时`
}

module.exports = {
  formatDurationMinutes
}
