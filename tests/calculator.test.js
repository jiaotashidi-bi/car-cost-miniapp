const test = require('node:test')
const assert = require('node:assert/strict')
const {
  calculateEnergyCost,
  calculateTripCost,
  summarizeExpenses,
  calculateFuelEconomy,
  getMaintenanceStatus
} = require('../services/calculator')

test('calculates gasoline energy cost', () => {
  assert.equal(calculateEnergyCost({
    distanceKm: 100,
    energyType: 'gasoline',
    fuelConsumption: 8,
    fuelPrice: 7.5
  }), 60)
})

test('calculates round-trip cost with ETC discount and people split', () => {
  assert.deepEqual(calculateTripCost({
    distanceKm: 100,
    roundTrip: true,
    energyType: 'gasoline',
    fuelConsumption: 8,
    fuelPrice: 7.5,
    toll: 50,
    useEtc: true,
    etcDiscount: 0.95,
    parkingCost: 20,
    people: 5
  }), {
    distanceKm: 200,
    energyCost: 120,
    tollCost: 95,
    parkingCost: 20,
    totalCost: 235,
    perPersonCost: 47,
    costPerKm: 1.18,
    cityDistanceKm: 200,
    highwayDistanceKm: 0,
    fuelLiters: 16,
    electricKwh: 0,
    effectiveFuelConsumption: 8
  })
})

test('uses different city and highway fuel consumption', () => {
  assert.deepEqual(calculateTripCost({
    distanceKm: 100,
    highwayDistanceKm: 70,
    energyType: 'gasoline',
    fuelConsumption: 8,
    cityFuelConsumption: 10,
    highwayFuelConsumption: 6,
    fuelPrice: 8,
    toll: 0,
    parkingCost: 0,
    people: 1
  }), {
    distanceKm: 100,
    energyCost: 57.6,
    tollCost: 0,
    parkingCost: 0,
    totalCost: 57.6,
    perPersonCost: 57.6,
    costPerKm: 0.58,
    cityDistanceKm: 30,
    highwayDistanceKm: 70,
    fuelLiters: 7.2,
    electricKwh: 0,
    effectiveFuelConsumption: 7.2
  })
})

test('summarizes expenses by month and category', () => {
  const summary = summarizeExpenses([
    { date: '2026-08-01', amount: 300, categoryId: 'fuel' },
    { date: '2026-08-02', amount: 20, categoryId: 'parking' },
    { date: '2026-07-31', amount: 99, categoryId: 'other' }
  ], '2026-08')
  assert.equal(summary.count, 2)
  assert.equal(summary.total, 320)
  assert.deepEqual(summary.byCategory, { fuel: 300, parking: 20 })
})

test('marks maintenance as soon when mileage threshold is near', () => {
  const result = getMaintenanceStatus({
    id: 'minor-service',
    intervalKm: 10000,
    intervalMonths: 12,
    lastMileage: 0,
    lastDate: '2026-01-01'
  }, {
    currentMileage: 9300,
    annualMileage: 12000
  }, '2026-06-01')
  assert.equal(result.status, 'soon')
  assert.equal(result.remainingKm, 700)
})

test('calculates real fuel economy between full-tank records', () => {
  const result = calculateFuelEconomy([
    { categoryId: 'fuel', mileage: 1000, createdAt: 1, energyDetail: { quantity: 40, isFullTank: true } },
    { categoryId: 'fuel', mileage: 1250, createdAt: 2, energyDetail: { quantity: 15, isFullTank: false } },
    { categoryId: 'fuel', mileage: 1500, createdAt: 3, energyDetail: { quantity: 25, isFullTank: true } },
    { categoryId: 'fuel', mileage: 2000, createdAt: 4, energyDetail: { quantity: 35, isFullTank: true } }
  ])
  assert.deepEqual(result, {
    consumption: 7.5,
    totalLiters: 75,
    distanceKm: 1000,
    intervals: 2
  })
})
