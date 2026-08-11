const storage = require('../../services/storage')
const { summarizeExpenses, getMaintenanceStatus, money } = require('../../services/calculator')
const { getCategory } = require('../../data/categories')
const { currentMonth, today } = require('../../utils/date')

Page({
  data: {
    vehicle: {},
    monthTotal: '0.00',
    yearTotal: '0.00',
    costPerKm: '0.00',
    monthLabel: '',
    nextPlan: null,
    recentExpenses: [],
    profileComplete: false
  },

  onShow() {
    this.loadDashboard()
  },

  loadDashboard() {
    const vehicle = storage.getVehicle()
    const expenses = storage.getExpenses()
    const month = currentMonth()
    const year = month.slice(0, 4)
    const monthSummary = summarizeExpenses(expenses, month)
    const yearSummary = summarizeExpenses(expenses, year)
    const yearMileageRecords = expenses
      .filter((item) => String(item.date || '').startsWith(year) && Number(item.mileage) > 0)
      .map((item) => Number(item.mileage))
    const yearDistance = yearMileageRecords.length
      ? Math.max(0, Number(vehicle.currentMileage || 0) - Math.min(...yearMileageRecords))
      : 0
    const plans = storage.getMaintenancePlans()
      .map((plan) => getMaintenanceStatus(plan, vehicle, today()))
      .sort((a, b) => {
        const aDays = a.remainingDays === null ? Number.MAX_SAFE_INTEGER : a.remainingDays
        const bDays = b.remainingDays === null ? Number.MAX_SAFE_INTEGER : b.remainingDays
        return aDays - bDays
      })
    const recentExpenses = expenses.slice(0, 4).map((item) => {
      const category = getCategory(item.categoryId)
      return {
        ...item,
        amountText: money(item.amount).toFixed(2),
        categoryName: category.name,
        categoryIcon: category.icon,
        categoryColor: category.color
      }
    })

    this.setData({
      vehicle,
      monthTotal: monthSummary.total.toFixed(2),
      yearTotal: yearSummary.total.toFixed(2),
      costPerKm: yearDistance ? money(yearSummary.total / yearDistance).toFixed(2) : '0.00',
      monthLabel: `${Number(month.slice(5))}月`,
      nextPlan: plans[0] || null,
      recentExpenses,
      profileComplete: storage.isVehicleProfileComplete()
    })
  },

  goTrip() {
    wx.switchTab({ url: '/pages/trip/trip' })
  },

  goLedger() {
    wx.switchTab({ url: '/pages/ledger/ledger' })
  },

  goGarage() {
    wx.switchTab({ url: '/pages/garage/garage' })
  },

  addExpense() {
    wx.navigateTo({ url: '/pages/expense-edit/expense-edit' })
  },

  setupVehicle() {
    wx.navigateTo({ url: '/pages/vehicle-edit/vehicle-edit' })
  }
})
