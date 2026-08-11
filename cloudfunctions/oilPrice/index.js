const https = require('https')
const cloud = require('wx-server-sdk')
const { normalizeProvince, normalizeGrade, parseTianapiResult } = require('./lib')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const TIANAPI_HOST = 'apis.tianapi.com'
const CACHE_TTL_MS = 12 * 60 * 60 * 1000
const RATE_WINDOW_MS = 60 * 1000
const RATE_LIMIT = 10
const cache = new Map()
const rateBuckets = new Map()

function checkRateLimit(openid) {
  if (!openid) return
  const now = Date.now()
  const timestamps = (rateBuckets.get(openid) || []).filter((time) => now - time < RATE_WINDOW_MS)
  if (timestamps.length >= RATE_LIMIT) throw new Error('油价查询过于频繁，请稍后再试')
  timestamps.push(now)
  rateBuckets.set(openid, timestamps)
}

function getJson(pathname, params) {
  const query = new URLSearchParams(params).toString()
  return new Promise((resolve, reject) => {
    const request = https.get({
      hostname: TIANAPI_HOST,
      path: `${pathname}?${query}`,
      protocol: 'https:',
      timeout: 8000,
      headers: { 'User-Agent': 'car-cost-miniapp/1.0' }
    }, (response) => {
      let body = ''
      response.setEncoding('utf8')
      response.on('data', (chunk) => {
        body += chunk
        if (body.length > 512 * 1024) request.destroy(new Error('油价响应数据过大'))
      })
      response.on('end', () => {
        if (response.statusCode < 200 || response.statusCode >= 300) {
          reject(new Error(`油价服务暂不可用（${response.statusCode}）`))
          return
        }
        try {
          resolve(JSON.parse(body))
        } catch (error) {
          reject(new Error('油价服务返回了无法解析的数据'))
        }
      })
    })
    request.on('timeout', () => request.destroy(new Error('油价服务响应超时')))
    request.on('error', reject)
  })
}

async function queryOilPrice(province, grade, key) {
  const cached = cache.get(province)
  if (cached && Date.now() - cached.createdAt < CACHE_TTL_MS) {
    return { data: parseTianapiResult(cached.payload, province, grade), cached: true }
  }

  const payload = await getJson('/oilprice/index', { key, prov: province })
  const data = parseTianapiResult(payload, province, grade)
  if (cache.size >= 40) cache.delete(cache.keys().next().value)
  cache.set(province, { createdAt: Date.now(), payload })
  return { data, cached: false }
}

exports.main = async (event) => {
  try {
    const key = process.env.TIANAPI_KEY
    if (!key) throw new Error('油价云函数尚未配置 TIANAPI_KEY')
    const wxContext = cloud.getWXContext()
    checkRateLimit(wxContext.OPENID)
    const province = normalizeProvince(event && event.province)
    const grade = normalizeGrade(event && event.grade)
    const result = await queryOilPrice(province, grade, key)
    return { ok: true, data: result.data, cached: result.cached }
  } catch (error) {
    console.error('oilPrice failed:', error.message)
    return { ok: false, error: error.message || '油价查询失败' }
  }
}
