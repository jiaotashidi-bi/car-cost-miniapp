const storage = require('../../services/storage')
const { STRATEGIES, planRoute, hasOnlineRoute } = require('../../services/route')
const { calculateTripCost, money } = require('../../services/calculator')
const { formatDurationMinutes } = require('../../utils/duration')
const { buildRouteMap } = require('../../utils/route-map')

Page({
  data: {
    hasOnlineRoute,
    strategies: STRATEGIES,
    strategyIndex: 0,
    vehicle: {},
    origin: '',
    destination: '',
    city: '',
    highwayPercent: '',
    manualRoadMix: false,
    parkingCost: '0',
    people: '1',
    useEtc: true,
    considerRestriction: false,
    roundTrip: false,
    result: null,
    calculating: false
  },

  onShow() {
    this.setData({ vehicle: storage.getVehicle() })
  },

  onInput(event) {
    this.setData({
      [event.currentTarget.dataset.field]: event.detail.value,
      result: null
    })
  },

  setHighwayPercent(event) {
    this.setData({ highwayPercent: String(event.currentTarget.dataset.value || ''), result: null })
  },

  onRoadMixModeChange(event) {
    const manualRoadMix = Boolean(event.detail.value)
    this.setData({
      manualRoadMix,
      highwayPercent: manualRoadMix && this.data.highwayPercent === '' ? '50' : this.data.highwayPercent,
      result: null
    })
  },

  onStrategyChange(event) {
    this.setData({ strategyIndex: Number(event.detail.value), result: null })
  },

  onSwitch(event) {
    this.setData({ [event.currentTarget.dataset.field]: event.detail.value, result: null })
  },

  swapPlaces() {
    this.setData({
      origin: this.data.destination,
      destination: this.data.origin,
      result: null
    })
  },

  async calculate() {
    if (this.data.calculating) return
    const highwayPercentText = String(this.data.highwayPercent || '').trim()
    const hasHighwayOverride = this.data.manualRoadMix && highwayPercentText !== ''
    const highwayPercent = Number(highwayPercentText)
    if (hasHighwayOverride && (!Number.isFinite(highwayPercent) || highwayPercent < 0 || highwayPercent > 100)) {
      wx.showToast({ title: '高速占比请填写0—100', icon: 'none' })
      return
    }
    if (!this.data.origin.trim() || !this.data.destination.trim()) {
      wx.showToast({ title: '请填写起点和终点', icon: 'none' })
      return
    }
    if (!this.data.hasOnlineRoute) {
      wx.showToast({ title: '在线路线暂不可用，请稍后再试', icon: 'none' })
      return
    }

    this.setData({ calculating: true })
    wx.showLoading({ title: '正在规划路线' })
    try {
      const route = await planRoute({
        origin: this.data.origin.trim(),
        destination: this.data.destination.trim(),
        city: this.data.city.trim(),
        strategyId: this.data.strategies[this.data.strategyIndex].id,
        plateNumber: this.data.considerRestriction ? (this.data.vehicle.plateNumber || '') : '',
        energyType: this.data.vehicle.energyType || 'gasoline'
      })

      const vehicle = this.data.vehicle
      const routeDistance = Math.max(0, Number(route.distanceKm) || 0)
      const tollRoadDistance = Math.min(routeDistance, Math.max(0, Number(route.tollDistanceKm) || 0))
      const highwayDistanceKm = hasHighwayOverride
        ? routeDistance * highwayPercent / 100
        : tollRoadDistance
      const roadSplitSource = hasHighwayOverride
        ? `按手动设置的${highwayPercent}%高速占比`
        : '按高德收费道路里程估算高速路段'
      const cost = calculateTripCost({
        distanceKm: route.distanceKm,
        highwayDistanceKm,
        toll: route.toll,
        roundTrip: this.data.roundTrip,
        useEtc: this.data.useEtc,
        etcDiscount: 0.95,
        parkingCost: this.data.parkingCost,
        people: this.data.people,
        energyType: vehicle.energyType,
        fuelConsumption: vehicle.fuelConsumption,
        cityFuelConsumption: vehicle.cityFuelConsumption,
        highwayFuelConsumption: vehicle.highwayFuelConsumption,
        fuelPrice: vehicle.oilPrice,
        powerConsumption: vehicle.powerConsumption,
        electricPrice: vehicle.electricPrice,
        electricRatio: vehicle.electricRatio
      })
      const energyLabel = vehicle.energyType === 'electric' ? '电费' : (vehicle.energyType === 'phev' ? '能源费' : '油费')
      const durationMinutes = Math.max(0, Number(route.durationMinutes) || 0) * (this.data.roundTrip ? 2 : 1)
      const routeMap = buildRouteMap(route)
      const { routePolyline, ...routeSummary } = route
      this.setData({
        result: {
          ...routeSummary,
          ...cost,
          ...routeMap,
          sourceText: '高德地图预估',
          energyLabel,
          totalText: cost.totalCost.toFixed(2),
          energyText: cost.energyCost.toFixed(2),
          tollText: cost.tollCost.toFixed(2),
          parkingText: cost.parkingCost.toFixed(2),
          perPersonText: cost.perPersonCost.toFixed(2),
          costPerKmText: cost.costPerKm.toFixed(2),
          distanceText: money(cost.distanceKm).toFixed(1),
          cityDistanceText: money(cost.cityDistanceKm).toFixed(1),
          highwayDistanceText: money(cost.highwayDistanceKm).toFixed(1),
          effectiveFuelConsumptionText: money(cost.effectiveFuelConsumption).toFixed(1),
          durationMinutes,
          durationText: formatDurationMinutes(durationMinutes),
          roadSplitSource
        }
      })
    } catch (error) {
      wx.showToast({ title: error.message || '计算失败，请稍后重试', icon: 'none', duration: 3000 })
    } finally {
      wx.hideLoading()
      this.setData({ calculating: false })
    }
  },

  saveTrip() {
    const result = this.data.result
    if (!result) return
    const { mapMarkers, mapPolyline, mapIncludePoints, ...savedResult } = result
    storage.saveTrip({
      origin: this.data.origin || '起点',
      destination: this.data.destination || '终点',
      strategyId: this.data.strategies[this.data.strategyIndex].id,
      roundTrip: this.data.roundTrip,
      result: savedResult
    })
    wx.showToast({ title: '已保存本次试算', icon: 'success' })
  },

  editVehicle() {
    wx.navigateTo({ url: '/pages/vehicle-edit/vehicle-edit' })
  }
})
