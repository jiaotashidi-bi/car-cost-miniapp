const test = require('node:test')
const assert = require('node:assert/strict')
const { formatDurationMinutes } = require('../utils/duration')

test('formats durations shorter than one hour as minutes', () => {
  assert.equal(formatDurationMinutes(45), '45分钟')
})

test('formats durations of at least one hour as hours and minutes', () => {
  assert.equal(formatDurationMinutes(60), '1小时')
  assert.equal(formatDurationMinutes(95), '1小时35分钟')
  assert.equal(formatDurationMinutes(125), '2小时5分钟')
})

test('hides empty or invalid durations', () => {
  assert.equal(formatDurationMinutes(0), '')
  assert.equal(formatDurationMinutes('invalid'), '')
})
