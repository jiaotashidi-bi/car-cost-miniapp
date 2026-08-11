const storage = require('../../services/storage')
const { EXPENSE_CATEGORIES, getCategory } = require('../../data/categories')
const { summarizeExpenses, money } = require('../../services/calculator')
const { currentMonth } = require('../../utils/date')
const { buildExpenseDisplay } = require('../../utils/expense-display')

Page({
  data: {
    month: currentMonth(),
    monthLabel: '',
    categories: [{ id: 'all', name: '全部' }, ...EXPENSE_CATEGORIES],
    selectedCategory: 'all',
    expenses: [],
    visibleExpenses: [],
    totalText: '0.00',
    count: 0,
    topCategoryText: '暂无'
  },

  onShow() {
    this.loadExpenses()
  },

  onPullDownRefresh() {
    this.loadExpenses()
    wx.stopPullDownRefresh()
  },

  loadExpenses() {
    const expenses = storage.getExpenses()
    this.setData({ expenses }, () => this.applyFilter())
  },

  applyFilter() {
    const monthExpenses = this.data.expenses.filter((item) => String(item.date || '').startsWith(this.data.month))
    const visibleExpenses = monthExpenses
      .filter((item) => this.data.selectedCategory === 'all' || item.categoryId === this.data.selectedCategory)
      .map((item) => {
        const category = getCategory(item.categoryId)
        const display = buildExpenseDisplay(item, category.name)
        return {
          ...item,
          ...display,
          amountText: money(item.amount).toFixed(2),
          categoryName: category.name,
          categoryColor: category.color,
          energyText: item.energyDetail && Number(item.energyDetail.quantity) > 0
            ? `${item.energyDetail.quantity} ${item.energyDetail.unit || ''}${Number(item.energyDetail.unitPrice) > 0 ? ` × ¥${item.energyDetail.unitPrice}` : ''}`
            : ''
        }
      })
    const summary = summarizeExpenses(monthExpenses)
    const topEntry = Object.entries(summary.byCategory).sort((a, b) => b[1] - a[1])[0]
    const topCategoryText = topEntry ? `${getCategory(topEntry[0]).name} ¥${money(topEntry[1]).toFixed(0)}` : '暂无'
    const parts = this.data.month.split('-')

    this.setData({
      visibleExpenses,
      totalText: summary.total.toFixed(2),
      count: monthExpenses.length,
      topCategoryText,
      monthLabel: `${parts[0]}年${Number(parts[1])}月`
    })
  },

  onMonthChange(event) {
    this.setData({ month: event.detail.value }, () => this.applyFilter())
  },

  selectCategory(event) {
    this.setData({ selectedCategory: event.currentTarget.dataset.id }, () => this.applyFilter())
  },

  addExpense() {
    const categoryId = this.data.selectedCategory
    const query = categoryId && categoryId !== 'all' ? `?categoryId=${encodeURIComponent(categoryId)}` : ''
    wx.navigateTo({ url: `/pages/expense-edit/expense-edit${query}` })
  },

  editExpense(event) {
    wx.navigateTo({ url: `/pages/expense-edit/expense-edit?id=${event.currentTarget.dataset.id}` })
  },

  deleteExpense(event) {
    const id = event.currentTarget.dataset.id
    wx.showModal({
      title: '删除这笔记录？',
      content: '删除后无法恢复。',
      confirmColor: '#B84A42',
      success: (result) => {
        if (!result.confirm) return
        storage.removeExpense(id)
        this.loadExpenses()
        wx.showToast({ title: '已删除', icon: 'success' })
      }
    })
  }
})
