const { CLOUD_ENV_ID, OIL_PRICE_FUNCTION_NAME } = require('../config/cloud')

function toUserOilPriceError(value, fallback = '油价查询暂不可用，请稍后再试') {
  const message = String(value || '').trim()
  if (!message) return fallback
  if (/TIANAPI|\bKEY\b|云函数|oilPrice|部署|云开发|环境变量|function/i.test(message)) return fallback
  return message
}

function requestReferencePrice({ province, grade }) {
  return new Promise((resolve, reject) => {
    if (!CLOUD_ENV_ID || !wx.cloud) {
      reject(new Error('在线油价暂不可用，请手工填写油价'))
      return
    }
    wx.cloud.callFunction({
      name: OIL_PRICE_FUNCTION_NAME,
      data: { province, grade },
      success(response) {
        const result = response.result || {}
        if (!result.ok) {
          console.error('oil price service returned error:', result.error)
          reject(new Error(toUserOilPriceError(result.error)))
          return
        }
        const payload = result.data || {}
        if (!(Number(payload.price) > 0)) {
          reject(new Error('油价服务返回了无效数据'))
          return
        }
        resolve(payload)
      },
      fail(error) {
        console.error('oil price service call failed:', error)
        reject(new Error('油价查询暂不可用，请稍后再试'))
      }
    })
  })
}

async function resolveOilPrice({ province, grade, actualPrice }) {
  const userPrice = Number(actualPrice)
  if (userPrice > 0) {
    return {
      price: userPrice,
      source: '用户实际价格',
      region: province || '',
      grade: grade || '',
      updatedAt: ''
    }
  }
  const reference = await requestReferencePrice({ province, grade })
  if (reference) return reference
  throw new Error('请先填写实际油价')
}

module.exports = {
  requestReferencePrice,
  resolveOilPrice,
  hasReferencePriceService: Boolean(CLOUD_ENV_ID)
}
