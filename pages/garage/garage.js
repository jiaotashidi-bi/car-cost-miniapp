const storage = require('../../services/storage')
const { getMaintenanceStatus, calculateFuelEconomy } = require('../../services/calculator')
const { today } = require('../../utils/date')

const ENERGY_NAMES = {
  gasoline: '汽油车',
  diesel: '柴油车',
  electric: '纯电车',
  phev: '插混/增程'
}

Page({
  data: {
    vehicle: {},
    energyName: '',
    energyDetail: '',
    plans: [],
    fuelEconomy: null,
    overdueCount: 0,
    soonCount: 0,
    normalCount: 0
  },

  onShow() {
    this.loadGarage()
  },

  onPullDownRefresh() {
    this.loadGarage()
    wx.stopPullDownRefresh()
  },

  loadGarage() {
    const vehicle = storage.getVehicle()
    const plans = storage.getMaintenancePlans()
      .map((plan) => {
        const status = getMaintenanceStatus(plan, vehicle, today())
        let dueText = ''
        if (status.status === 'overdue') {
          dueText = status.remainingKm !== null && status.remainingKm <= 0
            ? `已超过 ${Math.abs(Math.round(status.remainingKm))} km`
            : '已超过建议日期'
        } else if (status.remainingKm !== null && status.nextDate) {
          dueText = `剩余 ${Math.max(0, Math.round(status.remainingKm))} km · ${status.nextDate}`
        } else if (status.nextDate) {
          dueText = `预计 ${status.nextDate}`
        } else if (status.remainingKm !== null) {
          dueText = `剩余 ${Math.max(0, Math.round(status.remainingKm))} km`
        }
        return { ...status, dueText }
      })
      .sort((a, b) => {
        const order = { overdue: 0, soon: 1, normal: 2 }
        return order[a.status] - order[b.status]
      })
    const counts = plans.reduce((result, item) => {
      result[item.status] += 1
      return result
    }, { overdue: 0, soon: 0, normal: 0 })
    let energyDetail
    const fuelEconomy = calculateFuelEconomy(storage.getExpenses())
    if (vehicle.energyType === 'electric') {
      energyDetail = `${vehicle.powerConsumption} kWh/100km · ¥${vehicle.electricPrice}/kWh`
    } else if (vehicle.energyType === 'phev') {
      energyDetail = `市区/高速 ${vehicle.cityFuelConsumption}/${vehicle.highwayFuelConsumption}L · 电耗 ${vehicle.powerConsumption}kWh`
    } else {
      energyDetail = `${vehicle.fuelGrade}号 · 市区/高速 ${vehicle.cityFuelConsumption}/${vehicle.highwayFuelConsumption} L/100km`
    }

    this.setData({
      vehicle,
      energyName: ENERGY_NAMES[vehicle.energyType] || '燃油车',
      energyDetail,
      plans,
      fuelEconomy,
      overdueCount: counts.overdue,
      soonCount: counts.soon,
      normalCount: counts.normal
    })
  },

  editVehicle() {
    wx.navigateTo({ url: '/pages/vehicle-edit/vehicle-edit' })
  },

  manageData() {
    wx.navigateTo({ url: '/pages/data-management/data-management' })
  },

  completePlan(event) {
    const id = event.currentTarget.dataset.id
    const plan = this.data.plans.find((item) => item.id === id)
    if (!plan) return
    wx.showModal({
      title: `完成${plan.name}？`,
      content: `将以今天和当前 ${this.data.vehicle.currentMileage || 0} km 作为新的养护起点。`,
      confirmText: '确认完成',
      confirmColor: '#166B4F',
      success: (result) => {
        if (!result.confirm) return
        storage.saveMaintenancePlan({
          id,
          lastDate: today(),
          lastMileage: Number(this.data.vehicle.currentMileage) || 0
        })
        this.loadGarage()
        wx.showToast({ title: '养护周期已更新', icon: 'success' })
      }
    })
  },

  editPlan(event) {
    wx.navigateTo({ url: `/pages/maintenance-edit/maintenance-edit?id=${event.currentTarget.dataset.id}` })
  },

  addMaintenanceExpense() {
    wx.navigateTo({ url: '/pages/expense-edit/expense-edit?categoryId=maintenance' })
  }
})
