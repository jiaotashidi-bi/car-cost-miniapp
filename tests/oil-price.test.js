const test = require('node:test')
const assert = require('node:assert/strict')
const {
  normalizeProvince,
  normalizeGrade,
  parseTianapiResult
} = require('../cloudfunctions/oilPrice/lib')

test('normalizes province suffixes and validates grades', () => {
  assert.equal(normalizeProvince('广东省'), '广东')
  assert.equal(normalizeProvince('广西壮族自治区'), '广西')
  assert.equal(normalizeGrade('0号柴油'), '0号柴油')
  assert.throws(() => normalizeProvince('纽约'), /有效的省级地区/)
  assert.throws(() => normalizeGrade('89'), /仅支持/)
})

test('parses TianAPI province prices', () => {
  const result = parseTianapiResult({
    code: 200,
    msg: 'success',
    result: {
      prov: '浙江',
      p0: '6.58',
      p92: '7.01',
      p95: '7.46',
      p98: '8.18',
      time: '2026-08-11 08:00:00'
    }
  }, '浙江', '95')
  assert.equal(result.price, 7.46)
  assert.equal(result.prices['0号柴油'], 6.58)
  assert.equal(result.updatedAt, '2026-08-11 08:00:00')
})

test('rejects missing grades and upstream errors', () => {
  assert.throws(() => parseTianapiResult({
    code: 200,
    result: { prov: '北京', p92: '7.10' }
  }, '北京', '98'), /暂未提供98/)
  assert.throws(() => parseTianapiResult({ code: 230, msg: 'invalid key' }, '北京', '92'), /密钥无效/)
})
