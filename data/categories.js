const EXPENSE_CATEGORIES = [
  { id: 'fuel', name: '加油', icon: '⛽', color: '#E98D42' },
  { id: 'charging', name: '充电', icon: '⚡', color: '#38A378' },
  { id: 'parking', name: '停车', icon: 'P', color: '#4D83C7' },
  { id: 'toll', name: '高速费', icon: '路', color: '#6375B8' },
  { id: 'maintenance', name: '保养', icon: '养', color: '#17A087' },
  { id: 'repair', name: '维修', icon: '修', color: '#D56655' },
  { id: 'insurance', name: '保险税费', icon: '保', color: '#8B6BC3' },
  { id: 'wash', name: '洗车美容', icon: '洗', color: '#4E9CB3' },
  { id: 'accessory', name: '用品改装', icon: '装', color: '#C07A57' },
  { id: 'inspection', name: '年检', icon: '检', color: '#6E8B68' },
  { id: 'rescue', name: '道路救援', icon: '援', color: '#B36862' },
  { id: 'other', name: '其他', icon: '··', color: '#858C87' }
]

const DEFAULT_FORM_HINTS = {
  merchantPlaceholder: '例如：商家名称或发生地点',
  notePlaceholder: '例如：补充本次支出的具体内容'
}

const EXPENSE_FORM_HINTS = {
  fuel: { merchantPlaceholder: '例如：中石化文一路站', notePlaceholder: '例如：95号加满、含洗车券' },
  charging: { merchantPlaceholder: '例如：特来电城西充电站', notePlaceholder: '例如：快充、服务费已包含' },
  parking: { merchantPlaceholder: '例如：万象城地下停车场', notePlaceholder: '例如：停车3小时、商场抵扣1小时' },
  toll: { merchantPlaceholder: '例如：沪杭高速或ETC', notePlaceholder: '例如：杭州至上海单程通行费' },
  maintenance: { merchantPlaceholder: '例如：品牌4S店或养车门店', notePlaceholder: '例如：更换机油、机滤和空调滤芯' },
  repair: { merchantPlaceholder: '例如：城西汽车维修店', notePlaceholder: '例如：更换刹车片、修复右前轮异响' },
  insurance: { merchantPlaceholder: '例如：保险公司或车管所', notePlaceholder: '例如：交强险、商业险和车船税' },
  wash: { merchantPlaceholder: '例如：小象洗车滨江店', notePlaceholder: '例如：精洗、内饰清洁和打蜡' },
  accessory: { merchantPlaceholder: '例如：汽车用品店或改装门店', notePlaceholder: '例如：购买脚垫、行车记录仪或贴膜' },
  inspection: { merchantPlaceholder: '例如：机动车检测站', notePlaceholder: '例如：车辆年检和尾气检测' },
  rescue: { merchantPlaceholder: '例如：道路救援服务商', notePlaceholder: '例如：搭电、拖车或更换备胎' },
  other: DEFAULT_FORM_HINTS
}

function getCategory(id) {
  return EXPENSE_CATEGORIES.find((item) => item.id === id) || EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1]
}

function getExpenseFormHints(categoryId) {
  return EXPENSE_FORM_HINTS[categoryId] || DEFAULT_FORM_HINTS
}

module.exports = {
  EXPENSE_CATEGORIES,
  getCategory,
  getExpenseFormHints
}
