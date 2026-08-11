const test = require('node:test')
const assert = require('node:assert/strict')
const {
  MAX_ROUTE_POINTS,
  parseLocation,
  samplePoints,
  buildRouteMap
} = require('../utils/route-map')

test('parses AMap longitude-latitude locations', () => {
  assert.deepEqual(parseLocation('125.325,43.901'), { latitude: 43.901, longitude: 125.325 })
  assert.equal(parseLocation('invalid'), null)
})

test('limits long route polylines while preserving endpoints', () => {
  const points = Array.from({ length: 1000 }, (_, index) => ({
    latitude: 40 + index / 1000,
    longitude: 115 + index / 1000
  }))
  const sampled = samplePoints(points)
  assert.equal(sampled.length, MAX_ROUTE_POINTS)
  assert.deepEqual(sampled[0], points[0])
  assert.deepEqual(sampled[sampled.length - 1], points[points.length - 1])
})

test('builds map markers, bounds, and a route line', () => {
  const result = buildRouteMap({
    originLocation: '125.325,43.901',
    destinationLocation: '115.500,39.350',
    routePolyline: '125.325,43.901;121.500,41.200;115.500,39.350'
  })
  assert.equal(result.mapReady, true)
  assert.equal(result.mapMarkers.length, 2)
  assert.equal(result.mapMarkers[0].label.content, '起')
  assert.equal(result.mapMarkers[1].label.content, '终')
  assert.equal(result.mapPolyline[0].points.length, 3)
  assert.equal(result.mapIncludePoints.length, 2)
})

test('does not show a map when route coordinates are unavailable', () => {
  assert.deepEqual(buildRouteMap({}), { mapReady: false })
})
