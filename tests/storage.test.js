const test = require('node:test')
const assert = require('node:assert/strict')

const values = new Map()
global.wx = {
  getStorageSync(key) {
    return values.has(key) ? values.get(key) : ''
  },
  setStorageSync(key, value) {
    values.set(key, JSON.parse(JSON.stringify(value)))
  },
  removeStorageSync(key) {
    values.delete(key)
  }
}

const storage = require('../services/storage')

test('creates and restores a versioned local backup', () => {
  values.clear()
  storage.initialize()
  storage.saveVehicle({ nickname: '测试车', currentMileage: 12345 })
  storage.markVehicleProfileComplete()
  storage.saveExpense({ categoryId: 'fuel', amount: 300, date: '2026-08-11' })
  const backup = storage.createBackup()

  assert.equal(backup.format, 'car-cost-miniapp-backup')
  assert.equal(backup.data.vehicle.nickname, '测试车')
  assert.equal(backup.data.expenses.length, 1)

  storage.resetAllData()
  assert.equal(storage.getExpenses().length, 0)
  storage.restoreBackup(backup)
  assert.equal(storage.getVehicle().currentMileage, 12345)
  assert.equal(storage.getExpenses().length, 1)
  assert.equal(storage.isVehicleProfileComplete(), true)
})

test('rejects unknown backup formats', () => {
  assert.throws(() => storage.validateBackup({ format: 'unknown', version: 1 }), /有效/)
})

test('migrates an old average fuel consumption into city and highway values', () => {
  values.clear()
  values.set(storage.KEYS.VEHICLE, {
    nickname: '旧数据车辆',
    fuelConsumption: 10
  })
  const vehicle = storage.getVehicle()
  assert.equal(vehicle.cityFuelConsumption, 10)
  assert.equal(vehicle.highwayFuelConsumption, 10)
})
