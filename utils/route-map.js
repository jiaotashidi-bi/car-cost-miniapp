const MAX_ROUTE_POINTS = 420

function parseLocation(value) {
  if (!value) return null
  if (typeof value === 'object') {
    const latitude = Number(value.latitude)
    const longitude = Number(value.longitude)
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) return { latitude, longitude }
    return null
  }

  const parts = String(value).split(',')
  const longitude = Number(parts[0])
  const latitude = Number(parts[1])
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null
  return { latitude, longitude }
}

function samePoint(left, right) {
  return left && right
    && Math.abs(left.latitude - right.latitude) < 0.000001
    && Math.abs(left.longitude - right.longitude) < 0.000001
}

function uniquePoints(points) {
  return points.filter((point, index, items) => point && (index === 0 || !samePoint(point, items[index - 1])))
}

function samplePoints(points, limit = MAX_ROUTE_POINTS) {
  if (points.length <= limit) return points
  const sampled = []
  for (let index = 0; index < limit; index += 1) {
    const sourceIndex = Math.round(index * (points.length - 1) / (limit - 1))
    sampled.push(points[sourceIndex])
  }
  return uniquePoints(sampled)
}

function parsePolyline(value) {
  return uniquePoints(String(value || '').split(';').map(parseLocation).filter(Boolean))
}

function calculateScale(points) {
  const latitudes = points.map((point) => point.latitude)
  const longitudes = points.map((point) => point.longitude)
  const minLatitude = Math.min(...latitudes)
  const maxLatitude = Math.max(...latitudes)
  const minLongitude = Math.min(...longitudes)
  const maxLongitude = Math.max(...longitudes)
  const centerLatitude = (minLatitude + maxLatitude) / 2
  const latitudeKm = (maxLatitude - minLatitude) * 111
  const longitudeKm = (maxLongitude - minLongitude) * 111 * Math.max(0.2, Math.cos(centerLatitude * Math.PI / 180))
  const spanKm = Math.max(0.2, latitudeKm, longitudeKm)
  return Math.max(3, Math.min(18, Math.round(15 - Math.log(spanKm) / Math.log(2))))
}

function marker(id, content, point, backgroundColor) {
  return {
    id,
    ...point,
    width: 1,
    height: 1,
    label: {
      content,
      color: '#FFFFFF',
      fontSize: 12,
      borderRadius: 14,
      bgColor: backgroundColor,
      padding: 6,
      textAlign: 'center'
    }
  }
}

function buildRouteMap(route) {
  const origin = parseLocation(route && route.originLocation)
  const destination = parseLocation(route && route.destinationLocation)
  const routePoints = parsePolyline(route && route.routePolyline)
  const combined = uniquePoints([origin, ...routePoints, destination].filter(Boolean))
  if (combined.length < 2) return { mapReady: false }

  const points = samplePoints(combined)
  const latitudes = points.map((point) => point.latitude)
  const longitudes = points.map((point) => point.longitude)
  const minLatitude = Math.min(...latitudes)
  const maxLatitude = Math.max(...latitudes)
  const minLongitude = Math.min(...longitudes)
  const maxLongitude = Math.max(...longitudes)
  const start = origin || points[0]
  const end = destination || points[points.length - 1]

  return {
    mapReady: true,
    mapLatitude: (minLatitude + maxLatitude) / 2,
    mapLongitude: (minLongitude + maxLongitude) / 2,
    mapScale: calculateScale(points),
    mapMarkers: [
      marker(1, '起', start, '#2F88D3'),
      marker(2, '终', end, '#D97745')
    ],
    mapPolyline: [{
      points,
      color: '#2F88D3DD',
      width: 6,
      borderColor: '#FFFFFFCC',
      borderWidth: 2,
      arrowLine: true
    }],
    mapIncludePoints: [
      { latitude: minLatitude, longitude: minLongitude },
      { latitude: maxLatitude, longitude: maxLongitude }
    ]
  }
}

module.exports = {
  MAX_ROUTE_POINTS,
  parseLocation,
  parsePolyline,
  samplePoints,
  buildRouteMap
}
