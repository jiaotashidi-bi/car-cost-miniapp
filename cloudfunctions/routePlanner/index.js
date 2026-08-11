const https = require('https')
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const AMAP_HOST = 'restapi.amap.com'
const CACHE_TTL_MS = 5 * 60 * 1000
const RATE_WINDOW_MS = 60 * 1000
const RATE_LIMIT = 12
const cache = new Map()
const rateBuckets = new Map()

const AMAP_ERROR_MESSAGES = {
  USERKEY_PLAT_NOMATCH: '高德 Key 类型不正确，请使用服务平台为“Web服务”的 Key',
  INVALID_USER_KEY: '高德 Key 无效，请检查云函数环境变量',
  DAILY_QUERY_OVER_LIMIT: '高德接口今日调用额度已用完',
  ACCESS_TOO_FREQUENT: '高德接口调用过于频繁，请稍后再试'
}

const STRATEGIES = {
  smart: { value: 32, name: '智能推荐' },
  fastest: { value: 38, name: '时间优先' },
  shortest: { value: 32, name: '距离较短' },
  lowToll: { value: 36, name: '少收费' },
  highway: { value: 34, name: '高速优先' }
}

const CARTYPES = {
  gasoline: 0,
  diesel: 0,
  electric: 1,
  phev: 2
}

function cleanText(value, maxLength) {
  return String(value || '').trim().slice(0, maxLength)
}

function assertAmapSuccess(result, operation) {
  if (String(result.status) === '1') return
  const info = String(result.info || '')
  throw new Error(AMAP_ERROR_MESSAGES[info] || `${operation}失败：${info || '服务暂不可用'}`)
}

function assertRequest(event) {
  const origin = cleanText(event.origin, 80)
  const destination = cleanText(event.destination, 80)
  if (origin.length < 2 || destination.length < 2) throw new Error('起点和终点至少需要2个字符')
  return {
    origin,
    destination,
    city: cleanText(event.city, 30),
    strategyId: STRATEGIES[event.strategyId] ? event.strategyId : 'smart',
    plateNumber: cleanText(event.plateNumber, 10),
    energyType: CARTYPES[event.energyType] === undefined ? 'gasoline' : event.energyType
  }
}

function checkRateLimit(openid) {
  if (!openid) return
  const now = Date.now()
  const timestamps = (rateBuckets.get(openid) || []).filter((time) => now - time < RATE_WINDOW_MS)
  if (timestamps.length >= RATE_LIMIT) throw new Error('路线计算过于频繁，请稍后再试')
  timestamps.push(now)
  rateBuckets.set(openid, timestamps)
}

function getJson(pathname, params) {
  const query = new URLSearchParams(params).toString()
  return new Promise((resolve, reject) => {
    const request = https.get({
      hostname: AMAP_HOST,
      path: `${pathname}?${query}`,
      protocol: 'https:',
      timeout: 8000,
      headers: { 'User-Agent': 'car-cost-miniapp/1.0' }
    }, (response) => {
      let body = ''
      response.setEncoding('utf8')
      response.on('data', (chunk) => {
        body += chunk
        if (body.length > 2 * 1024 * 1024) request.destroy(new Error('高德响应数据过大'))
      })
      response.on('end', () => {
        if (response.statusCode < 200 || response.statusCode >= 300) {
          reject(new Error(`高德服务暂不可用（${response.statusCode}）`))
          return
        }
        try {
          resolve(JSON.parse(body))
        } catch (error) {
          reject(new Error('高德服务返回了无法解析的数据'))
        }
      })
    })
    request.on('timeout', () => request.destroy(new Error('高德服务响应超时')))
    request.on('error', reject)
  })
}

function joinAddressParts(parts) {
  return parts
    .flatMap((part) => Array.isArray(part) ? part : [part])
    .map((part) => String(part || '').trim())
    .filter(Boolean)
    .filter((part, index, items) => index === 0 || part !== items[index - 1])
    .join('')
}

async function searchPoi(address, city, key) {
  const result = await getJson('/v5/place/text', {
    key,
    keywords: address,
    region: city,
    city_limit: city ? 'true' : 'false',
    page_size: 5,
    output: 'JSON'
  })
  assertAmapSuccess(result, '高德地点搜索')
  const point = Array.isArray(result.pois) ? result.pois.find((item) => item && item.location) : null
  if (!point) return null
  return {
    location: point.location,
    formattedAddress: joinAddressParts([
      point.pname,
      point.cityname,
      point.adname,
      point.address,
      point.name
    ]) || address,
    adcode: point.adcode || '',
    source: 'poi'
  }
}

async function geocode(address, city, key) {
  const result = await getJson('/v3/geocode/geo', {
    key,
    address,
    city,
    output: 'JSON'
  })
  const point = result.geocodes && result.geocodes[0]
  assertAmapSuccess(result, '高德地址解析')
  if (!point || !point.location) {
    const poi = await searchPoi(address, city, key)
    if (poi) return poi
    throw new Error(`没有找到“${address}”，请补充城市或详细地址`)
  }
  return {
    location: point.location,
    formattedAddress: point.formatted_address || address,
    adcode: point.adcode || '',
    source: 'geocode'
  }
}

function selectPath(paths, strategyId) {
  if (!paths.length) return null
  if (strategyId === 'shortest') {
    return [...paths].sort((a, b) => Number(a.distance || 0) - Number(b.distance || 0))[0]
  }
  return paths[0]
}

function getRoutePolyline(path, limit = 520) {
  const raw = (Array.isArray(path && path.steps) ? path.steps : [])
    .map((step) => String(step.polyline || '').trim())
    .filter(Boolean)
    .join(';')
  const points = raw.split(';').filter(Boolean)
  if (points.length <= limit) return points.join(';')
  return Array.from({ length: limit }, (_, index) => (
    points[Math.round(index * (points.length - 1) / (limit - 1))]
  )).join(';')
}

async function fetchRoute(input, key) {
  const [originPoint, destinationPoint] = await Promise.all([
    geocode(input.origin, input.city, key),
    geocode(input.destination, input.city, key)
  ])
  const strategy = STRATEGIES[input.strategyId]
  const result = await getJson('/v5/direction/driving', {
    key,
    origin: originPoint.location,
    destination: destinationPoint.location,
    strategy: strategy.value,
    cartype: CARTYPES[input.energyType],
    plate: input.plateNumber,
    show_fields: 'cost,polyline',
    output: 'JSON'
  })
  const paths = result.route && Array.isArray(result.route.paths) ? result.route.paths : []
  const path = selectPath(paths, input.strategyId)
  if (String(result.status) !== '1' || !path) throw new Error(result.info || '暂时无法规划这条路线')
  const cost = path.cost || {}

  return {
    provider: 'amap-cloud',
    distanceKm: Number(path.distance || 0) / 1000,
    durationMinutes: Math.round(Number(cost.duration || 0) / 60),
    toll: Number(cost.tolls || 0),
    tollDistanceKm: Number(cost.toll_distance || 0) / 1000,
    trafficLights: Number(cost.traffic_lights || 0),
    restriction: String(path.restriction || '0'),
    originLocation: originPoint.location,
    destinationLocation: destinationPoint.location,
    routePolyline: getRoutePolyline(path),
    originName: originPoint.formattedAddress,
    destinationName: destinationPoint.formattedAddress,
    strategyName: strategy.name,
    alternativeCount: paths.length,
    estimatedAt: new Date().toISOString()
  }
}

exports.main = async (event) => {
  try {
    const key = process.env.AMAP_WEB_KEY
    if (!key) throw new Error('云函数尚未配置 AMAP_WEB_KEY')
    const wxContext = cloud.getWXContext()
    checkRateLimit(wxContext.OPENID)
    const input = assertRequest(event || {})
    const cacheKey = JSON.stringify(input)
    const cached = cache.get(cacheKey)
    if (cached && Date.now() - cached.createdAt < CACHE_TTL_MS) {
      return { ok: true, data: cached.data, cached: true }
    }
    const data = await fetchRoute(input, key)
    if (cache.size >= 100) cache.delete(cache.keys().next().value)
    cache.set(cacheKey, { createdAt: Date.now(), data })
    return { ok: true, data, cached: false }
  } catch (error) {
    console.error('routePlanner failed:', error.message)
    return {
      ok: false,
      error: error.message || '路线规划失败'
    }
  }
}
