const DEFAULT_MAINTENANCE_RULES = [
  { id: 'minor-service', name: '小保养', description: '机油与机油滤芯', intervalKm: 10000, intervalMonths: 12, icon: '养' },
  { id: 'major-service', name: '大保养', description: '按车辆手册检查并更换项目', intervalKm: 40000, intervalMonths: 36, icon: '大' },
  { id: 'tire-rotation', name: '轮胎换位', description: '检查磨损、胎压与偏磨', intervalKm: 10000, intervalMonths: 12, icon: '胎' },
  { id: 'tire-replace', name: '轮胎检查', description: '结合胎龄、里程和花纹深度判断', intervalKm: 60000, intervalMonths: 60, icon: '轮' },
  { id: 'brake-fluid', name: '刹车油检查', description: '检测含水率，按车况更换', intervalKm: 40000, intervalMonths: 24, icon: '刹' },
  { id: 'battery', name: '蓄电池检查', description: '检测电压与启动能力', intervalKm: 0, intervalMonths: 36, icon: '电' },
  { id: 'inspection', name: '车辆年检', description: '以当地法规和车辆类型为准', intervalKm: 0, intervalMonths: 12, icon: '检' },
  { id: 'insurance', name: '车辆保险', description: '交强险及商业险续保', intervalKm: 0, intervalMonths: 12, icon: '保' }
]

module.exports = {
  DEFAULT_MAINTENANCE_RULES
}
