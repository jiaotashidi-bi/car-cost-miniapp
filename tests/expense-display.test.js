const test = require('node:test')
const assert = require('node:assert/strict')
const { buildExpenseDisplay } = require('../utils/expense-display')

test('uses the expense note as the ledger card title', () => {
  assert.deepEqual(
    buildExpenseDisplay({ note: '空气滤芯', merchant: '京东' }, '用品改装'),
    { displayTitle: '空气滤芯', displayMerchant: '京东' }
  )
})

test('falls back to the merchant without repeating it in metadata', () => {
  assert.deepEqual(
    buildExpenseDisplay({ merchant: '中国石化' }, '加油'),
    { displayTitle: '中国石化', displayMerchant: '' }
  )
})

test('provides a readable title for old records without details', () => {
  assert.deepEqual(
    buildExpenseDisplay({}, '用品改装'),
    { displayTitle: '用品改装支出', displayMerchant: '' }
  )
})
