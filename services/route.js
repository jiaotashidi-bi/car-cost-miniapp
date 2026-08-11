const { AMAP_WEB_KEY } = require('../config/services')
const { CLOUD_ENV_ID, ROUTE_FUNCTION_NAME } = require('../config/cloud')

const STRATEGIES = [
  { id: 'smart', name: '智能推荐', amap: 32 },
  { id: 'fastest', name: '时间优先', amap: 38 },
  { id: 'shortest', name: '距离较短', amap: 32 },
  { id: 'lowToll', name: '少收费', amap: 36 },
  { id: 'highway', name: '高速优先', amap: 34 }
]

const CARTYPES = {
  gasoline: 0,
  diesel: 0,
  electric: 1,
  phev: 2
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

const AMAP_ERROR_MESSAGES = {
  USERKEY_PLAT_NOMATCH: '路线服务暂不可用，请稍后再试',
  INVALID_USER_KEY: '路线服务暂不可用，请稍后再试',
  DAILY_QUERY_OVER_LIMIT: '今日路线查询次数已用完，请稍后再试',
  ACCESS_TOO_FREQUENT: '路线查询过于频繁，请稍后再试'
}

function toUserRouteError(value, fallback = '路线服务暂不可用，请稍后再试') {
  const message = String(value || '').trim()
  if (!message) return fallback
  if (/AMAP|USERKEY|\bKEY\b|云函数|routePlanner|部署|云开发|环境变量|环境 ID|function/i.test(message)) {
    return fallback
  }
  return message
}

function assertAmapSuccess(result, operation) {
  if (String(result.status) === '1') return
  const info = String(result.info || '')
  console.error(`${operation} failed:`, info)
  throw new Error(AMAP_ERROR_MESSAGES[info] || `${operation}失败，请稍后再试`)
}

function request(url, data) {
  return new Promise((resolve, reject) => {
    wx.request({
      url,
      data,
      timeout: 10000,
      success(response) {
        if (response.statusCode >= 200 && response.statusCode < 300) resolve(response.data)
        else {
          console.error('route request failed:', response.statusCode)
          reject(new Error('路线服务暂不可用，请稍后再试'))
        }
      },
      fail(error) {
        console.error('route network failed:', error)
        reject(new Error('网络连接异常，请稍后再试'))
      }
    })
  })
}

function callCloudRoute(data) {
  return new Promise((resolve, reject) => {
    if (!wx.cloud) {
      reject(new Error('当前版本暂不支持在线路线计算'))
      return
    }
    wx.cloud.callFunction({
      name: ROUTE_FUNCTION_NAME,
      data,
      success(response) {
        const result = response.result || {}
        if (!result.ok) {
          console.error('route service returned error:', result.error)
          reject(new Error(toUserRouteError(result.error)))
          return
        }
        resolve(result.data)
      },
      fail(error) {
        console.error('route service call failed:', error)
        reject(new Error('路线服务暂不可用，请稍后再试'))
      }
    })
  })
}

async function geocodeDirect(address, city) {
  const result = await request('https://restapi.amap.com/v3/geocode/geo', {
    key: AMAP_WEB_KEY,
    address,
    city: city || '',
    output: 'JSON'
  })
  const item = result.geocodes && result.geocodes[0]
  assertAmapSuccess(result, '地址解析')
  if (!item || !item.location) return searchPoiDirect(address, city)
  return item
}

async function searchPoiDirect(address, city) {
  const result = await request('https://restapi.amap.com/v5/place/text', {
    key: AMAP_WEB_KEY,
    keywords: address,
    region: city || '',
    city_limit: city ? 'true' : 'false',
    page_size: 5,
    output: 'JSON'
  })
  assertAmapSuccess(result, '地点搜索')
  const item = Array.isArray(result.pois) ? result.pois.find((poi) => poi && poi.location) : null
  if (!item) throw new Error(`没有找到“${address}”，请补充城市或详细地址`)
  const formattedAddress = [item.pname, item.cityname, item.adname, item.address, item.name]
    .flatMap((part) => Array.isArray(part) ? part : [part])
    .map((part) => String(part || '').trim())
    .filter(Boolean)
    .filter((part, index, parts) => index === 0 || part !== parts[index - 1])
    .join('')
  return { ...item, formatted_address: formattedAddress || address }
}

async function planDirectRoute(input) {
  const [originPoint, destinationPoint] = await Promise.all([
    geocodeDirect(input.origin, input.city),
    geocodeDirect(input.destination, input.city)
  ])
  const strategy = STRATEGIES.find((item) => item.id === input.strategyId) || STRATEGIES[0]
  const result = await request('https://restapi.amap.com/v5/direction/driving', {
    key: AMAP_WEB_KEY,
    origin: originPoint.location,
    destination: destinationPoint.location,
    strategy: strategy.amap,
    cartype: CARTYPES[input.energyType] || 0,
    plate: input.plateNumber || '',
    show_fields: 'cost,polyline',
    output: 'JSON'
  })
  const paths = result.route && Array.isArray(result.route.paths) ? result.route.paths : []
  const sortedPaths = input.strategyId === 'shortest'
    ? [...paths].sort((a, b) => Number(a.distance || 0) - Number(b.distance || 0))
    : paths
  const path = sortedPaths[0]
  if (!path) throw new Error(result.info || '暂时无法规划这条路线')
  const cost = path.cost || {}

  return {
    provider: 'amap-direct',
    distanceKm: Number(path.distance || 0) / 1000,
    durationMinutes: Math.round(Number(cost.duration || 0) / 60),
    toll: Number(cost.tolls || 0),
    tollDistanceKm: Number(cost.toll_distance || 0) / 1000,
    trafficLights: Number(cost.traffic_lights || 0),
    originLocation: originPoint.location,
    destinationLocation: destinationPoint.location,
    routePolyline: getRoutePolyline(path),
    originName: originPoint.formatted_address || input.origin,
    destinationName: destinationPoint.formatted_address || input.destination,
    strategyName: strategy.name,
    alternativeCount: paths.length
  }
}

async function planRoute(input) {
  if (CLOUD_ENV_ID) return callCloudRoute(input)
  if (AMAP_WEB_KEY) return planDirectRoute(input)
  const error = new Error('在线路线暂不可用，请稍后再试')
  error.code = 'ROUTE_SERVICE_MISSING'
  throw error
}

module.exports = {
  STRATEGIES,
  planRoute,
  hasOnlineRoute: Boolean(CLOUD_ENV_ID || AMAP_WEB_KEY)
}
