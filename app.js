const storage = require('./services/storage')
const { CLOUD_ENV_ID } = require('./config/cloud')

App({
  globalData: {
    vehicle: null,
    cloudReady: false
  },

  onLaunch() {
    storage.initialize()
    this.globalData.vehicle = storage.getVehicle()
    this.initializeCloud()
  },

  initializeCloud() {
    if (!CLOUD_ENV_ID) {
      return false
    }
    if (!wx.cloud) {
      return false
    }
    try {
      wx.cloud.init({
        env: CLOUD_ENV_ID,
        traceUser: true
      })
      this.globalData.cloudReady = true
      return true
    } catch (error) {
      this.globalData.cloudReady = false
      console.error('cloud initialization failed:', error)
      return false
    }
  },

  refreshVehicle() {
    this.globalData.vehicle = storage.getVehicle()
    return this.globalData.vehicle
  }
})
