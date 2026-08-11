const { DEFAULT_MAINTENANCE_RULES } = require('../data/maintenance-rules')
const { today } = require('../utils/date')

const KEYS = {
  VEHICLE: 'car_cost_vehicle_v1',
  EXPENSES: 'car_cost_expenses_v1',
  MAINTENANCE: 'car_cost_maintenance_v1',
  TRIPS: 'car_cost_trips_v1',
  ONBOARDING: 'car_cost_onboarding_v1'
}

const DEFAULT_VEHICLE = {
  id: 'primary',
  nickname: '我的爱车',
  brandModel: '',
  plateNumber: '',
  energyType: 'gasoline',
  fuelGrade: '92',
  oilProvince: '',
  fuelConsumption: 8,
  cityFuelConsumption: 8,
  highwayFuelConsumption: 8,
  powerConsumption: 15,
  oilPrice: 7.8,
  oilPriceSource: '用户手工填写',
  oilPriceUpdatedAt: '',
  electricPrice: 1.2,
  electricRatio: 0.6,
  currentMileage: 0,
  annualMileage: 12000,
  purchaseDate: today(),
  purchasePrice: 0
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function normalizeVehicle(vehicle) {
  const raw = vehicle || {}
  const result = { ...clone(DEFAULT_VEHICLE), ...raw }
  const average = Number(result.fuelConsumption) > 0 ? Number(result.fuelConsumption) : 0
  if (!(Number(raw.cityFuelConsumption) > 0)) {
    result.cityFuelConsumption = average
  }
  if (!(Number(raw.highwayFuelConsumption) > 0)) {
    result.highwayFuelConsumption = average
  }
  return result
}

function initialize() {
  if (!wx.getStorageSync(KEYS.VEHICLE)) wx.setStorageSync(KEYS.VEHICLE, clone(DEFAULT_VEHICLE))
  if (!wx.getStorageSync(KEYS.EXPENSES)) wx.setStorageSync(KEYS.EXPENSES, [])
  if (!wx.getStorageSync(KEYS.TRIPS)) wx.setStorageSync(KEYS.TRIPS, [])
  if (!wx.getStorageSync(KEYS.MAINTENANCE)) {
    const vehicle = getVehicle()
    const plans = DEFAULT_MAINTENANCE_RULES.map((rule) => ({
      ...rule,
      lastDate: vehicle.purchaseDate || today(),
      lastMileage: 0
    }))
    wx.setStorageSync(KEYS.MAINTENANCE, plans)
  }
}

function getVehicle() {
  return normalizeVehicle(wx.getStorageSync(KEYS.VEHICLE) || {})
}

function saveVehicle(vehicle) {
  wx.setStorageSync(KEYS.VEHICLE, { ...getVehicle(), ...vehicle })
}

function markVehicleProfileComplete() {
  wx.setStorageSync(KEYS.ONBOARDING, true)
}

function isVehicleProfileComplete() {
  return Boolean(wx.getStorageSync(KEYS.ONBOARDING))
}

function getExpenses() {
  return wx.getStorageSync(KEYS.EXPENSES) || []
}

function saveExpense(expense) {
  const expenses = getExpenses()
  const record = {
    ...expense,
    id: expense.id || `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    createdAt: expense.createdAt || Date.now()
  }
  const index = expenses.findIndex((item) => item.id === record.id)
  if (index >= 0) expenses[index] = record
  else expenses.unshift(record)
  wx.setStorageSync(KEYS.EXPENSES, expenses)
  return record
}

function removeExpense(id) {
  wx.setStorageSync(KEYS.EXPENSES, getExpenses().filter((item) => item.id !== id))
}

function getMaintenancePlans() {
  return wx.getStorageSync(KEYS.MAINTENANCE) || []
}

function saveMaintenancePlan(plan) {
  const plans = getMaintenancePlans()
  const index = plans.findIndex((item) => item.id === plan.id)
  if (index >= 0) plans[index] = { ...plans[index], ...plan }
  else plans.push(plan)
  wx.setStorageSync(KEYS.MAINTENANCE, plans)
}

function getTrips() {
  return wx.getStorageSync(KEYS.TRIPS) || []
}

function saveTrip(trip) {
  const trips = getTrips()
  trips.unshift({ ...trip, id: `${Date.now()}`, createdAt: Date.now() })
  wx.setStorageSync(KEYS.TRIPS, trips.slice(0, 20))
}

function createBackup() {
  return {
    format: 'car-cost-miniapp-backup',
    version: 1,
    appName: '车里有数',
    exportedAt: new Date().toISOString(),
    data: {
      vehicle: getVehicle(),
      expenses: getExpenses(),
      maintenance: getMaintenancePlans(),
      trips: getTrips(),
      onboardingComplete: isVehicleProfileComplete()
    }
  }
}

function validateBackup(backup) {
  if (!backup || backup.format !== 'car-cost-miniapp-backup' || Number(backup.version) !== 1) {
    throw new Error('这不是有效的“车里有数”备份文件')
  }
  const data = backup.data
  if (!data || typeof data.vehicle !== 'object' || Array.isArray(data.vehicle)) {
    throw new Error('备份中的车辆档案无效')
  }
  const arrayFields = ['expenses', 'maintenance', 'trips']
  arrayFields.forEach((field) => {
    if (!Array.isArray(data[field])) throw new Error(`备份中的 ${field} 数据无效`)
  })
  if (data.expenses.length > 10000 || data.maintenance.length > 200 || data.trips.length > 500) {
    throw new Error('备份数据量异常，已停止导入')
  }
  return true
}

function restoreBackup(backup) {
  validateBackup(backup)
  const data = backup.data
  wx.setStorageSync(KEYS.VEHICLE, normalizeVehicle(clone(data.vehicle)))
  wx.setStorageSync(KEYS.EXPENSES, clone(data.expenses))
  wx.setStorageSync(KEYS.MAINTENANCE, clone(data.maintenance))
  wx.setStorageSync(KEYS.TRIPS, clone(data.trips))
  wx.setStorageSync(KEYS.ONBOARDING, Boolean(data.onboardingComplete))
}

function resetAllData() {
  Object.values(KEYS).forEach((key) => wx.removeStorageSync(key))
  initialize()
}

module.exports = {
  KEYS,
  DEFAULT_VEHICLE,
  initialize,
  getVehicle,
  saveVehicle,
  markVehicleProfileComplete,
  isVehicleProfileComplete,
  getExpenses,
  saveExpense,
  removeExpense,
  getMaintenancePlans,
  saveMaintenancePlan,
  getTrips,
  saveTrip,
  createBackup,
  validateBackup,
  restoreBackup,
  resetAllData
}
