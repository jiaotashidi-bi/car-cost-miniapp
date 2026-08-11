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

function getCategory(id) {
  return EXPENSE_CATEGORIES.find((item) => item.id === id) || EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1]
}

module.exports = {
  EXPENSE_CATEGORIES,
  getCategory
}
