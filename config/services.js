// 仅用于没有云开发时的本地调试。正式环境请保持为空，使用 routePlanner 云函数，
// 并把高德 Web 服务 Key 配置为云函数环境变量 AMAP_WEB_KEY。
const AMAP_WEB_KEY = ''

// 已改用 oilPrice 云函数接入地区油价。此地址仅保留给特殊的本地调试适配器。
const OIL_PRICE_API = ''

module.exports = {
  AMAP_WEB_KEY,
  OIL_PRICE_API
}
