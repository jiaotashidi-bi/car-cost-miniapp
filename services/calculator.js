const { addMonths, daysBetween, today } = require('../utils/date')

function number(value, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function money(value) {
  return Math.round((number(value) + Number.EPSILON) * 100) / 100
}

function positiveOrFallback(value, fallback) {
  const parsed = number(value)
  return parsed > 0 ? parsed : Math.max(0, number(fallback))
}

function calculateEnergyBreakdown({
  distanceKm,
  highwayDistanceKm = 0,
  energyType = 'gasoline',
  fuelConsumption = 0,
  cityFuelConsumption = 0,
  highwayFuelConsumption = 0,
  fuelPrice = 0,
  powerConsumption = 0,
  electricPrice = 0,
  electricRatio = 0.5
}) {
  const distance = Math.max(0, number(distanceKm))
  const highwayDistance = Math.min(distance, Math.max(0, number(highwayDistanceKm)))
  const cityDistance = Math.max(0, distance - highwayDistance)
  const ratio = Math.min(1, Math.max(0, number(electricRatio, 0.5)))
  const cityConsumption = positiveOrFallback(cityFuelConsumption, fuelConsumption)
  const highwayConsumption = positiveOrFallback(highwayFuelConsumption, fuelConsumption)
  const fullFuelLiters = (cityDistance * cityConsumption + highwayDistance * highwayConsumption) / 100
  const fullElectricKwh = distance * Math.max(0, number(powerConsumption)) / 100
  let fuelLiters = fullFuelLiters
  let electricKwh = 0

  if (energyType === 'electric') {
    fuelLiters = 0
    electricKwh = fullElectricKwh
  } else if (energyType === 'phev') {
    fuelLiters = fullFuelLiters * (1 - ratio)
    electricKwh = fullElectricKwh * ratio
  }

  const energyCost = money(
    fuelLiters * Math.max(0, number(fuelPrice))
      + electricKwh * Math.max(0, number(electricPrice))
  )

  return {
    energyCost,
    cityDistanceKm: money(cityDistance),
    highwayDistanceKm: money(highwayDistance),
    fuelLiters: money(fuelLiters),
    electricKwh: money(electricKwh),
    effectiveFuelConsumption: distance ? money(fuelLiters * 100 / distance) : 0
  }
}

function calculateEnergyCost(options) {
  return calculateEnergyBreakdown(options).energyCost
}

function calculateTripCost(options) {
  const multiplier = options.roundTrip ? 2 : 1
  const distanceKm = number(options.distanceKm) * multiplier
  const highwayDistanceKm = Math.min(
    distanceKm,
    Math.max(0, number(options.highwayDistanceKm)) * multiplier
  )
  const rawToll = number(options.toll) * multiplier
  const etcDiscount = options.useEtc ? number(options.etcDiscount, 0.95) : 1
  const tollCost = money(rawToll * etcDiscount)
  const energy = calculateEnergyBreakdown({ ...options, distanceKm, highwayDistanceKm })
  const energyCost = energy.energyCost
  const parkingCost = money(number(options.parkingCost))
  const totalCost = money(energyCost + tollCost + parkingCost)
  const distanceBasedCost = money(energyCost + parkingCost)
  const people = Math.max(1, Math.floor(number(options.people, 1)))

  return {
    distanceKm: money(distanceKm),
    energyCost,
    tollCost,
    parkingCost,
    totalCost,
    perPersonCost: money(totalCost / people),
    costPerKm: distanceKm ? money(distanceBasedCost / distanceKm) : 0,
    cityDistanceKm: energy.cityDistanceKm,
    highwayDistanceKm: energy.highwayDistanceKm,
    fuelLiters: energy.fuelLiters,
    electricKwh: energy.electricKwh,
    effectiveFuelConsumption: energy.effectiveFuelConsumption
  }
}

function summarizeExpenses(expenses, month) {
  const filtered = (expenses || []).filter((item) => !month || String(item.date || '').startsWith(month))
  const byCategory = {}
  let total = 0

  filtered.forEach((item) => {
    const amount = number(item.amount)
    total += amount
    byCategory[item.categoryId] = money(number(byCategory[item.categoryId]) + amount)
  })

  return {
    count: filtered.length,
    total: money(total),
    byCategory
  }
}

function calculateFuelEconomy(expenses) {
  const records = (expenses || [])
    .filter((item) => item.categoryId === 'fuel'
      && Number(item.mileage) >= 0
      && Number(item.energyDetail && item.energyDetail.quantity) > 0)
    .sort((a, b) => {
      const mileageDiff = Number(a.mileage) - Number(b.mileage)
      if (mileageDiff) return mileageDiff
      return Number(a.createdAt || 0) - Number(b.createdAt || 0)
    })

  let anchor = null
  let pendingLiters = 0
  let totalLiters = 0
  let totalDistance = 0
  let intervals = 0

  records.forEach((record) => {
    const detail = record.energyDetail || {}
    const mileage = Number(record.mileage)
    const liters = Number(detail.quantity)
    if (!anchor) {
      if (detail.isFullTank) anchor = { mileage }
      return
    }
    pendingLiters += liters
    if (!detail.isFullTank) return
    const distance = mileage - anchor.mileage
    if (distance >= 10 && pendingLiters > 0) {
      totalDistance += distance
      totalLiters += pendingLiters
      intervals += 1
    }
    anchor = { mileage }
    pendingLiters = 0
  })

  if (!intervals || !totalDistance) return null
  return {
    consumption: money(totalLiters * 100 / totalDistance),
    totalLiters: money(totalLiters),
    distanceKm: money(totalDistance),
    intervals
  }
}

function getMaintenanceStatus(plan, vehicle, referenceDate = today()) {
  const currentMileage = number(vehicle && vehicle.currentMileage)
  const annualMileage = Math.max(1, number(vehicle && vehicle.annualMileage, 12000))
  const lastMileage = number(plan.lastMileage)
  const intervalKm = number(plan.intervalKm)
  const nextMileage = intervalKm ? lastMileage + intervalKm : 0
  const remainingKm = nextMileage ? nextMileage - currentMileage : null
  const nextDate = plan.intervalMonths ? addMonths(plan.lastDate || referenceDate, plan.intervalMonths) : ''
  const remainingDaysByDate = nextDate ? daysBetween(referenceDate, nextDate) : null
  const remainingDaysByMileage = remainingKm === null ? null : Math.round(remainingKm / (annualMileage / 365))
  const candidates = [remainingDaysByDate, remainingDaysByMileage].filter((item) => item !== null)
  const remainingDays = candidates.length ? Math.min(...candidates) : null

  let status = 'normal'
  let statusText = '状态正常'
  if (remainingDays !== null && remainingDays <= 0) {
    status = 'overdue'
    statusText = '建议尽快检查'
  } else if ((remainingDays !== null && remainingDays <= 30) || (remainingKm !== null && remainingKm <= 1000)) {
    status = 'soon'
    statusText = '即将到期'
  }

  return {
    ...plan,
    nextMileage,
    nextDate,
    remainingKm,
    remainingDays,
    status,
    statusText
  }
}

module.exports = {
  number,
  money,
  calculateEnergyBreakdown,
  calculateEnergyCost,
  calculateTripCost,
  summarizeExpenses,
  calculateFuelEconomy,
  getMaintenanceStatus
}
