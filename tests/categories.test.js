const test = require('node:test')
const assert = require('node:assert/strict')
const { EXPENSE_CATEGORIES, getExpenseFormHints } = require('../data/categories')

test('provides contextual form hints for every expense category', () => {
  EXPENSE_CATEGORIES.forEach((category) => {
    const hints = getExpenseFormHints(category.id)
    assert.ok(hints.merchantPlaceholder)
    assert.ok(hints.notePlaceholder)
  })
})

test('uses repair-specific hints instead of fuel hints', () => {
  const hints = getExpenseFormHints('repair')
  assert.match(hints.merchantPlaceholder, /维修/)
  assert.match(hints.notePlaceholder, /更换|修复/)
  assert.doesNotMatch(`${hints.merchantPlaceholder}${hints.notePlaceholder}`, /中石化|加油|95号/)
})
