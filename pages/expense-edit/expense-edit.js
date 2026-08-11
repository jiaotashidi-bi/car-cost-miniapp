const storage = require('../../services/storage')
const { EXPENSE_CATEGORIES, getExpenseFormHints } = require('../../data/categories')
const { today } = require('../../utils/date')
const { calculateFuelEconomy } = require('../../services/calculator')

function getEnergyState(categoryId, detail, vehicle) {
  const isFuel = categoryId === 'fuel'
  const isCharging = categoryId === 'charging'
  const value = detail || {}
  const grade = value.grade || (isFuel ? vehicle.fuelGrade : '')
  return {
    showEnergyFields: isFuel || isCharging,
    isFuel,
    energyQuantityLabel: isFuel ? '加油量（L）' : '充电量（kWh）',
    energyPriceLabel: isFuel ? '单价（元/L）' : '单价（元/kWh）',
    quantity: value.quantity ? String(value.quantity) : '',
    unitPrice: value.unitPrice ? String(value.unitPrice) : '',
    isFullTank: Boolean(value.isFullTank),
    energyGrade: grade,
    energyGradeLabel: /^\d+$/.test(grade) ? `${grade}号` : grade
  }
}

function normalizeEnergyValues(amountValue, quantityValue, unitPriceValue) {
  let amount = Number(amountValue) || 0
  let quantity = Number(quantityValue) || 0
  let unitPrice = Number(unitPriceValue) || 0
  if (amount > 0 && unitPrice > 0 && !quantity) quantity = amount / unitPrice
  else if (quantity > 0 && unitPrice > 0 && !amount) amount = quantity * unitPrice
  else if (amount > 0 && quantity > 0 && !unitPrice) unitPrice = amount / quantity
  return {
    amount: Math.round(amount * 100) / 100,
    quantity: Math.round(quantity * 1000) / 1000,
    unitPrice: Math.round(unitPrice * 1000) / 1000
  }
}

Page({
  data: {
    id: '',
    categories: EXPENSE_CATEGORIES,
    categoryIndex: 0,
    amount: '',
    date: today(),
    mileage: '',
    merchant: '',
    note: '',
    merchantPlaceholder: getExpenseFormHints('fuel').merchantPlaceholder,
    notePlaceholder: getExpenseFormHints('fuel').notePlaceholder,
    showEnergyFields: false,
    isFuel: false,
    energyQuantityLabel: '',
    energyPriceLabel: '',
    quantity: '',
    unitPrice: '',
    isFullTank: false,
    energyGrade: '',
    energyGradeLabel: '',
    saving: false,
    isEdit: false
  },

  onLoad(options) {
    const vehicle = storage.getVehicle()
    if (!options.id) {
      let categoryIndex = 0
      if (options.categoryId) {
        const selectedIndex = EXPENSE_CATEGORIES.findIndex((item) => item.id === options.categoryId)
        if (selectedIndex >= 0) categoryIndex = selectedIndex
      }
      this.setData({
        categoryIndex,
        ...getExpenseFormHints(EXPENSE_CATEGORIES[categoryIndex].id),
        ...getEnergyState(EXPENSE_CATEGORIES[categoryIndex].id, null, vehicle)
      })
      return
    }
    const expense = storage.getExpenses().find((item) => item.id === options.id)
    if (!expense) return
    const categoryIndex = Math.max(0, EXPENSE_CATEGORIES.findIndex((item) => item.id === expense.categoryId))
    this.setData({
      id: expense.id,
      categoryIndex,
      amount: String(expense.amount || ''),
      date: expense.date || today(),
      mileage: expense.mileage ? String(expense.mileage) : '',
      merchant: expense.merchant || '',
      note: expense.note || '',
      ...getExpenseFormHints(expense.categoryId),
      ...getEnergyState(expense.categoryId, expense.energyDetail, vehicle),
      isEdit: true
    })
    wx.setNavigationBarTitle({ title: '编辑支出' })
  },

  onInput(event) {
    this.setData({ [event.currentTarget.dataset.field]: event.detail.value })
  },

  onCategoryChange(event) {
    const categoryIndex = Number(event.detail.value)
    const categoryId = this.data.categories[categoryIndex].id
    this.setData({
      categoryIndex,
      ...getExpenseFormHints(categoryId),
      ...getEnergyState(categoryId, null, storage.getVehicle())
    })
  },

  onFullTankChange(event) {
    this.setData({ isFullTank: event.detail.value })
  },

  syncEnergyAmounts() {
    if (!this.data.showEnergyFields) return
    const values = normalizeEnergyValues(this.data.amount, this.data.quantity, this.data.unitPrice)
    this.setData({
      amount: values.amount ? String(values.amount) : this.data.amount,
      quantity: values.quantity ? String(values.quantity) : this.data.quantity,
      unitPrice: values.unitPrice ? String(values.unitPrice) : this.data.unitPrice
    })
  },

  onDateChange(event) {
    this.setData({ date: event.detail.value })
  },

  save() {
    if (this.data.saving) return
    const values = normalizeEnergyValues(this.data.amount, this.data.quantity, this.data.unitPrice)
    const amount = values.amount
    if (!(amount > 0)) {
      wx.showToast({ title: '请输入正确金额', icon: 'none' })
      return
    }

    this.setData({ saving: true })
    const mileage = Number(this.data.mileage) || 0
    const category = this.data.categories[this.data.categoryIndex]
    const expense = {
      id: this.data.id || undefined,
      categoryId: category.id,
      amount,
      date: this.data.date,
      mileage,
      merchant: this.data.merchant.trim(),
      note: this.data.note.trim()
    }
    if (this.data.showEnergyFields) {
      expense.energyDetail = {
        quantity: values.quantity,
        unitPrice: values.unitPrice,
        isFullTank: this.data.isFuel && this.data.isFullTank,
        grade: this.data.isFuel ? this.data.energyGrade : '',
        unit: this.data.isFuel ? 'L' : 'kWh'
      }
    }
    storage.saveExpense(expense)

    const vehicle = storage.getVehicle()
    const vehicleUpdates = {}
    if (mileage > Number(vehicle.currentMileage || 0)) {
      vehicleUpdates.currentMileage = mileage
    }
    if (values.unitPrice > 0 && category.id === 'fuel') vehicleUpdates.oilPrice = values.unitPrice
    if (values.unitPrice > 0 && category.id === 'charging') vehicleUpdates.electricPrice = values.unitPrice
    if (category.id === 'fuel') {
      const fuelEconomy = calculateFuelEconomy(storage.getExpenses())
      if (fuelEconomy && fuelEconomy.intervals >= 2) vehicleUpdates.fuelConsumption = fuelEconomy.consumption
    }
    if (Object.keys(vehicleUpdates).length) {
      storage.saveVehicle(vehicleUpdates)
      getApp().refreshVehicle()
    }

    wx.showToast({ title: this.data.isEdit ? '已更新' : '已记下', icon: 'success' })
    setTimeout(() => wx.navigateBack(), 500)
  }
})
