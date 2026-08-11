function cleanText(value) {
  return String(value || '').trim()
}

function buildExpenseDisplay(item, categoryName) {
  const note = cleanText(item && item.note)
  const merchant = cleanText(item && item.merchant)
  const category = cleanText(categoryName) || '其他'
  const title = note || merchant || `${category}支出`

  return {
    displayTitle: title,
    displayMerchant: merchant && merchant !== title ? merchant : ''
  }
}

module.exports = {
  buildExpenseDisplay
}
