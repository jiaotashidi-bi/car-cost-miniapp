const storage = require('../../services/storage')

Page({
  data: {
    id: '',
    form: {},
    saving: false
  },

  onLoad(options) {
    const plan = storage.getMaintenancePlans().find((item) => item.id === options.id)
    if (!plan) {
      wx.showToast({ title: '没有找到该养护计划', icon: 'none' })
      setTimeout(() => wx.navigateBack(), 500)
      return
    }
    this.setData({ id: plan.id, form: plan })
    wx.setNavigationBarTitle({ title: plan.name })
  },

  onInput(event) {
    this.setData({ [`form.${event.currentTarget.dataset.field}`]: event.detail.value })
  },

  onDateChange(event) {
    this.setData({ 'form.lastDate': event.detail.value })
  },

  save() {
    if (this.data.saving) return
    const form = this.data.form
    const intervalKm = Number(form.intervalKm) || 0
    const intervalMonths = Number(form.intervalMonths) || 0
    if (intervalKm <= 0 && intervalMonths <= 0) {
      wx.showToast({ title: '里程或时间周期至少填写一项', icon: 'none' })
      return
    }
    this.setData({ saving: true })
    storage.saveMaintenancePlan({
      ...form,
      intervalKm,
      intervalMonths,
      lastMileage: Number(form.lastMileage) || 0
    })
    wx.showToast({ title: '养护计划已更新', icon: 'success' })
    setTimeout(() => wx.navigateBack(), 500)
  }
})
