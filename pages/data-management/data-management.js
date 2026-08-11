const storage = require('../../services/storage')
const { formatDate } = require('../../utils/date')

const MAX_BACKUP_BYTES = 2 * 1024 * 1024

Page({
  data: {
    expenseCount: 0,
    tripCount: 0,
    maintenanceCount: 0,
    backupSize: '0 KB',
    busy: false
  },

  onShow() {
    this.refreshStats()
  },

  refreshStats() {
    const backup = storage.createBackup()
    const bytes = unescape(encodeURIComponent(JSON.stringify(backup))).length
    this.setData({
      expenseCount: backup.data.expenses.length,
      tripCount: backup.data.trips.length,
      maintenanceCount: backup.data.maintenance.length,
      backupSize: bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`
    })
  },

  exportBackup() {
    if (this.data.busy) return
    this.setData({ busy: true })
    const backup = storage.createBackup()
    const content = JSON.stringify(backup, null, 2)
    const fileName = `车里有数备份-${formatDate(new Date())}.json`
    const filePath = `${wx.env.USER_DATA_PATH}/${fileName}`
    const fileSystem = wx.getFileSystemManager()
    fileSystem.writeFile({
      filePath,
      data: content,
      encoding: 'utf8',
      success: () => {
        if (typeof wx.shareFileMessage === 'function') {
          wx.shareFileMessage({
            filePath,
            fileName,
            fail: (error) => {
              if (!String(error.errMsg || '').includes('cancel')) this.copyBackupToClipboard(content)
            },
            complete: () => this.setData({ busy: false })
          })
        } else {
          this.copyBackupToClipboard(content)
          this.setData({ busy: false })
        }
      },
      fail: () => {
        this.setData({ busy: false })
        wx.showToast({ title: '生成备份文件失败', icon: 'none' })
      }
    })
  },

  copyBackupToClipboard(content) {
    wx.setClipboardData({
      data: content,
      success: () => wx.showToast({ title: '备份已复制到剪贴板', icon: 'success' })
    })
  },

  importFromFile() {
    if (this.data.busy) return
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['json'],
      success: (result) => {
        const file = result.tempFiles && result.tempFiles[0]
        if (!file) return
        if (Number(file.size) > MAX_BACKUP_BYTES) {
          wx.showToast({ title: '备份文件不能超过2MB', icon: 'none' })
          return
        }
        this.setData({ busy: true })
        wx.getFileSystemManager().readFile({
          filePath: file.path,
          encoding: 'utf8',
          success: (readResult) => this.confirmRestore(readResult.data),
          fail: () => wx.showToast({ title: '无法读取备份文件', icon: 'none' }),
          complete: () => this.setData({ busy: false })
        })
      }
    })
  },

  importFromClipboard() {
    wx.getClipboardData({
      success: (result) => this.confirmRestore(result.data),
      fail: () => wx.showToast({ title: '无法读取剪贴板', icon: 'none' })
    })
  },

  viewPrivacy() {
    wx.navigateTo({ url: '/pages/privacy/privacy' })
  },

  confirmRestore(content) {
    let backup
    try {
      backup = JSON.parse(content)
      storage.validateBackup(backup)
    } catch (error) {
      wx.showToast({ title: error.message || '备份文件无效', icon: 'none', duration: 3000 })
      return
    }
    const data = backup.data
    wx.showModal({
      title: '恢复这份备份？',
      content: `备份时间：${String(backup.exportedAt || '未知').slice(0, 10)}\n支出 ${data.expenses.length} 笔，行程 ${data.trips.length} 条。当前本地数据将被替换。`,
      confirmText: '确认恢复',
      confirmColor: '#166B4F',
      success: (result) => {
        if (!result.confirm) return
        storage.restoreBackup(backup)
        getApp().refreshVehicle()
        this.refreshStats()
        wx.showToast({ title: '数据已恢复', icon: 'success' })
      }
    })
  },

  resetData() {
    wx.showModal({
      title: '清空所有本地数据？',
      content: '车辆档案、账本、行程和养护记录都会被删除。建议先导出备份，此操作无法撤销。',
      confirmText: '确认清空',
      confirmColor: '#B84A42',
      success: (result) => {
        if (!result.confirm) return
        storage.resetAllData()
        getApp().refreshVehicle()
        this.refreshStats()
        wx.showToast({ title: '本地数据已清空', icon: 'success' })
      }
    })
  }
})
