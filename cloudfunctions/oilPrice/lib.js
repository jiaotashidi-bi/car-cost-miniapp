const PROVINCES = [
  '北京', '天津', '河北', '山西', '内蒙古', '辽宁', '吉林', '黑龙江', '上海', '江苏',
  '浙江', '安徽', '福建', '江西', '山东', '河南', '湖北', '湖南', '广东', '广西',
  '海南', '重庆', '四川', '贵州', '云南', '西藏', '陕西', '甘肃', '青海', '宁夏', '新疆'
]

const GRADE_FIELDS = {
  92: 'p92',
  95: 'p95',
  98: 'p98',
  '0号柴油': 'p0'
}

function normalizeProvince(value) {
  const input = String(value || '').trim().slice(0, 12)
  const normalized = input
    .replace(/壮族自治区$|回族自治区$|维吾尔自治区$|自治区$|特别行政区$|省$|市$/u, '')
  if (!PROVINCES.includes(normalized)) throw new Error('请选择有效的省级地区')
  return normalized
}

function normalizeGrade(value) {
  const grade = String(value || '').trim()
  if (!GRADE_FIELDS[grade]) throw new Error('仅支持92、95、98号汽油或0号柴油')
  return grade
}

function positiveNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : null
}

function parseTianapiResult(payload, province, grade) {
  if (!payload || Number(payload.code) !== 200 || !payload.result) {
    const code = Number(payload && payload.code)
    const errors = {
      130: '油价查询过于频繁，请稍后再试',
      150: '油价接口今日额度已用完',
      160: '尚未在 TianAPI 申请实时油价接口',
      180: '油价接口 IP 白名单限制了云函数访问',
      190: 'TianAPI 密钥已停用',
      230: 'TianAPI 密钥无效',
      240: '油价云函数尚未配置 TIANAPI_KEY'
    }
    throw new Error(errors[code] || String((payload && payload.msg) || '上游油价服务暂不可用'))
  }

  const result = payload.result
  const prices = {
    92: positiveNumber(result.p92),
    95: positiveNumber(result.p95),
    98: positiveNumber(result.p98),
    '0号柴油': positiveNumber(result.p0)
  }
  const price = prices[grade]
  if (!price) throw new Error(`${province}暂未提供${grade}的有效参考价`)

  return {
    provider: 'tianapi',
    source: 'TianAPI 省级当日参考价',
    region: String(result.prov || province),
    grade,
    price,
    prices,
    updatedAt: String(result.time || new Date().toISOString())
  }
}

module.exports = {
  PROVINCES,
  GRADE_FIELDS,
  normalizeProvince,
  normalizeGrade,
  parseTianapiResult
}
