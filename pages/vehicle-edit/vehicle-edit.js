const storage = require('../../services/storage')
const { requestReferencePrice, hasReferencePriceService } = require('../../services/oil-price')

const ENERGY_TYPES = [
  { id: 'gasoline', name: '汽油车' },
  { id: 'diesel', name: '柴油车' },
  { id: 'electric', name: '纯电车' },
  { id: 'phev', name: '插混/增程' }
]
const FUEL_GRADES = ['92', '95', '98', '0号柴油', '其他']
const OIL_PROVINCES = [
  '请选择地区', '北京', '天津', '河北', '山西', '内蒙古', '辽宁', '吉林', '黑龙江',
  '上海', '江苏', '浙江', '安徽', '福建', '江西', '山东', '河南', '湖北', '湖南',
  '广东', '广西', '海南', '重庆', '四川', '贵州', '云南', '西藏', '陕西', '甘肃',
  '青海', '宁夏', '新疆'
]
const ONLINE_GRADES = ['92', '95', '98', '0号柴油']

Page({
  data: {
    form: {},
    energyTypes: ENERGY_TYPES,
    energyIndex: 0,
    fuelGrades: FUEL_GRADES,
    fuelGradeIndex: 0,
    oilProvinces: OIL_PROVINCES,
    oilProvinceIndex: 0,
    hasReferencePriceService,
    fetchingOilPrice: false,
    saving: false
  },

  onLoad() {
    const vehicle = storage.getVehicle()
    const energyIndex = Math.max(0, ENERGY_TYPES.findIndex((item) => item.id === vehicle.energyType))
    const fuelGradeIndex = Math.max(0, FUEL_GRADES.indexOf(vehicle.fuelGrade))
    const oilProvinceIndex = Math.max(0, OIL_PROVINCES.indexOf(vehicle.oilProvince))
    this.setData({ form: vehicle, energyIndex, fuelGradeIndex, oilProvinceIndex })
  },

  onInput(event) {
    const field = event.currentTarget.dataset.field
    const updates = { [`form.${field}`]: event.detail.value }
    if (field === 'oilPrice') {
      updates['form.oilPriceSource'] = '用户手工填写'
      updates['form.oilPriceUpdatedAt'] = ''
    }
    this.setData(updates)
  },

  onEnergyChange(event) {
    const energyIndex = Number(event.detail.value)
    this.setData({
      energyIndex,
      'form.energyType': this.data.energyTypes[energyIndex].id
    })
  },

  onFuelGradeChange(event) {
    const fuelGradeIndex = Number(event.detail.value)
    this.setData({
      fuelGradeIndex,
      'form.fuelGrade': this.data.fuelGrades[fuelGradeIndex],
      'form.oilPriceSource': '用户手工填写',
      'form.oilPriceUpdatedAt': ''
    })
  },

  onOilProvinceChange(event) {
    const oilProvinceIndex = Number(event.detail.value)
    this.setData({
      oilProvinceIndex,
      'form.oilProvince': oilProvinceIndex > 0 ? this.data.oilProvinces[oilProvinceIndex] : '',
      'form.oilPriceSource': '用户手工填写',
      'form.oilPriceUpdatedAt': ''
    })
  },

  async fetchOilPrice() {
    if (this.data.fetchingOilPrice) return
    const province = this.data.form.oilProvince
    const grade = this.data.form.fuelGrade
    if (!province) {
      wx.showToast({ title: '请先选择油价地区', icon: 'none' })
      return
    }
    if (!ONLINE_GRADES.includes(grade)) {
      wx.showToast({ title: '“其他”标号暂不支持在线查询', icon: 'none' })
      return
    }

    this.setData({ fetchingOilPrice: true })
    wx.showLoading({ title: '查询今日油价' })
    try {
      const reference = await requestReferencePrice({ province, grade })
      this.setData({
        'form.oilPrice': Number(reference.price).toFixed(2),
        'form.oilPriceSource': reference.source,
        'form.oilPriceUpdatedAt': reference.updatedAt,
        'form.oilProvince': reference.region || province
      })
      wx.showToast({ title: `已采用${grade}参考价`, icon: 'success' })
    } catch (error) {
      wx.showToast({ title: error.message || '油价查询失败', icon: 'none', duration: 3000 })
    } finally {
      wx.hideLoading()
      this.setData({ fetchingOilPrice: false })
    }
  },

  onPurchaseDateChange(event) {
    this.setData({ 'form.purchaseDate': event.detail.value })
  },

  save() {
    if (this.data.saving) return
    const form = this.data.form
    if (!String(form.nickname || '').trim()) {
      wx.showToast({ title: '请给爱车起个名字', icon: 'none' })
      return
    }
    if (Number(form.currentMileage) < 0 || Number(form.annualMileage) < 0) {
      wx.showToast({ title: '里程不能为负数', icon: 'none' })
      return
    }

    const numericFields = [
      'fuelConsumption', 'cityFuelConsumption', 'highwayFuelConsumption',
      'powerConsumption', 'oilPrice', 'electricPrice',
      'electricRatio', 'currentMileage', 'annualMileage', 'purchasePrice'
    ]
    const value = { ...form, nickname: form.nickname.trim() }
    numericFields.forEach((field) => {
      value[field] = Number(value[field]) || 0
    })
    if (value.energyType !== 'electric'
      && (!(value.cityFuelConsumption > 0) || !(value.highwayFuelConsumption > 0))) {
      wx.showToast({ title: '请填写市区和高速油耗', icon: 'none' })
      return
    }
    if (value.cityFuelConsumption > 0 && value.highwayFuelConsumption > 0) {
      value.fuelConsumption = Number(((value.cityFuelConsumption + value.highwayFuelConsumption) / 2).toFixed(2))
    }
    value.electricRatio = Math.min(1, Math.max(0, value.electricRatio))
    this.setData({ saving: true })
    storage.saveVehicle(value)
    storage.markVehicleProfileComplete()
    getApp().refreshVehicle()
    wx.showToast({ title: '车辆档案已保存', icon: 'success' })
    setTimeout(() => wx.navigateBack(), 500)
  }
})
