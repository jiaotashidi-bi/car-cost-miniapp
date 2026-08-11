# 车里有数 / Car Cost Mini Program

> 每一公里，心里有数。Know the cost behind every kilometre.

“车里有数”是一款使用微信原生框架开发的个人汽车费用、行程成本与养护提醒小程序。项目支持燃油车、纯电车和插混/增程车型，并通过微信云函数安全调用高德路线服务和省级油价数据源。

Car Cost Mini Program is a native WeChat Mini Program for personal vehicle expenses, trip-cost estimates, and maintenance reminders. It supports fuel, battery-electric, and plug-in hybrid/range-extended vehicles, with third-party route and fuel-price services proxied through WeChat Cloud Functions.

## 中文说明

### 主要功能

- **行程费用试算**：输入起点和终点，获取高德推荐路线、里程、预计通行费与耗时。
- **路线地图**：行程计算完成后显示起终点和本次高德规划路线，支持拖动与缩放查看。
- **分路况油耗**：车辆档案分别保存市区油耗和高速油耗；试算时按收费道路里程估算高速路段，其余按市区路段计算。
- **完整成本构成**：计算油费/电费、ETC 折扣、往返、停车费、人均费用和每公里成本。
- **汽车费用账本**：记录加油、充电、洗车、保险、停车、保养、轮胎和汽车用品等支出。
- **真实油耗分析**：根据连续两次“加满”之间的加油量和里程差计算实际油耗。
- **养护提醒**：按时间和里程双规则预测小保养、大保养、轮胎、刹车油、蓄电池、年检和保险。
- **本地数据管理**：车辆、账单、试算历史和养护计划默认保存在本机，支持 JSON 备份、恢复与重置。
- **省级参考油价**：可按地区和燃油标号查询当日参考价，也可填写实际成交价。

### 计算口径

燃油行程的核心计算方式为：

```text
市区用油量 = 市区里程 × 市区百公里油耗 ÷ 100
高速用油量 = 高速里程 × 高速百公里油耗 ÷ 100
油费 =（市区用油量 + 高速用油量）× 油价
总费用 = 油费/电费 + 通行费 + 停车费
每公里费用 =（油费/电费 + 停车费）÷ 总里程（不含通行费）
```

高德路线接口当前提供的是收费道路里程，因此项目将其作为高速里程的近似值。通行费、路况划分和油价均为估算信息，实际金额以车辆仪表、收费站、ETC 账单及加油站成交价为准。

### 快速开始

#### 1. 准备本地配置

复制两个示例文件，并填入你自己的配置：

```powershell
Copy-Item project.config.example.json project.config.json
Copy-Item config/cloud.example.js config/cloud.js
```

- 在 `project.config.json` 中把 `YOUR_MINIPROGRAM_APPID` 替换为你的小程序 AppID。
- 在 `config/cloud.js` 中把 `YOUR_CLOUDBASE_ENV_ID` 替换为你的微信云开发环境 ID。
- 使用微信开发者工具导入本目录，云函数根目录为 `cloudfunctions/`。

#### 2. 配置高德路线服务

1. 在高德开放平台创建 **Web 服务 API** Key。
2. 在微信开发者工具中上传并部署 `cloudfunctions/routePlanner`，选择“云端安装依赖”。
3. 在该云函数的环境变量中添加：

```text
AMAP_WEB_KEY=你的高德Web服务Key
```

#### 3. 配置地区油价服务

1. 申请 TianAPI 实时油价接口。
2. 上传并部署 `cloudfunctions/oilPrice`，选择“云端安装依赖”。
3. 在该云函数的环境变量中添加：

```text
TIANAPI_KEY=你的TianAPI密钥
```

API Key 只应保存在云函数环境变量中，不要写入客户端源码或提交到 Git。

#### 4. 测试

项目没有运行时 npm 依赖；Node.js 仅用于本地检查：

```powershell
npm test
npm run check
```

### 目录结构

```text
car-cost-miniapp/
├─ cloudfunctions/          微信云函数：路线规划与油价代理
├─ config/                 客户端服务配置与脱敏示例
├─ data/                   费用分类和默认养护规则
├─ docs/                   配置说明
├─ pages/                  小程序页面
├─ services/               计算、存储和服务适配层
├─ tests/                  核心逻辑单元测试
├─ utils/                  日期等通用工具
└─ app.js / app.json       小程序入口
```

### 隐私与安全

- 公开仓库不包含真实 AppID、云环境 ID、高德 Key、TianAPI Key 或预览二维码。
- `project.config.json` 和 `config/cloud.js` 是本地私有文件，已通过 `.gitignore` 排除。
- 业务数据目前默认使用微信本地存储，不会自动上传到项目作者的服务器。
- 在正式发布前，请根据实际收集的数据完善微信隐私保护指引、账号注销和数据删除能力。

### 当前限制

- 当前只管理一辆主要车辆，多车辆和家庭共享仍待开发。
- 收费道路里程仅用于近似区分高速与市区路段，并非精确道路分类。
- 省级油价不等同于中石油、中石化某一座油站的实时成交价。
- 默认养护周期仅作提醒，实际保养请以车辆说明书和专业检查为准。

---

## English

### Features

- **Trip cost estimation:** plan a route by origin and destination and obtain estimated distance, duration, and tolls from AMap.
- **Route map:** display the selected AMap route after calculation, with pan and zoom controls.
- **Road-specific fuel economy:** store separate urban and highway consumption values and calculate fuel use for each road segment.
- **Cost breakdown:** estimate fuel/electricity, ETC-discounted tolls, round trips, parking, per-person cost, and cost per kilometre.
- **Expense ledger:** track fuel, charging, washing, insurance, parking, maintenance, tyres, and accessories.
- **Measured fuel economy:** calculate actual consumption between consecutive full-tank records.
- **Maintenance reminders:** combine mileage and time intervals for servicing, tyres, fluids, batteries, inspections, and insurance.
- **Local data management:** keep vehicle, expense, trip, and maintenance data on the device, with JSON backup and restore.
- **Regional fuel prices:** query daily provincial reference prices or enter the actual station price manually.

### Cost model

```text
Urban litres = urban distance × urban L/100 km ÷ 100
Highway litres = highway distance × highway L/100 km ÷ 100
Fuel cost = (urban litres + highway litres) × fuel price
Total trip cost = energy cost + tolls + parking
Cost per kilometre = (energy cost + parking) ÷ distance (excluding tolls)
```

The AMap response currently exposes toll-road distance, which this project uses as an approximation of highway distance. Route classification, tolls, and regional fuel prices are estimates; actual dashboard readings, ETC statements, and station prices take precedence.

### Quick start

1. Copy `project.config.example.json` to `project.config.json` and enter your own Mini Program AppID.
2. Copy `config/cloud.example.js` to `config/cloud.js` and enter your own CloudBase environment ID.
3. Import the directory into WeChat Developer Tools.
4. Deploy `routePlanner` and set `AMAP_WEB_KEY` in its Cloud Function environment variables.
5. Deploy `oilPrice` and set `TIANAPI_KEY` in its Cloud Function environment variables.
6. Run `npm test` and `npm run check` for local verification.

Never commit real API keys. Keep all third-party credentials in Cloud Function environment variables.

### Privacy and security

- The public repository excludes real AppIDs, CloudBase environment IDs, API keys, and preview QR codes.
- Local configuration files are ignored by Git; sanitized example files are provided instead.
- Application data is stored locally by default and is not automatically sent to the repository owner.
- Before production release, provide a complete WeChat privacy notice plus account and data deletion workflows where applicable.

### Roadmap

- Multiple vehicles and household sharing
- Cloud synchronization and account migration
- More accurate road-type classification
- Receipt/odometer image recognition
- Richer cost trends and depreciation analysis

### Disclaimer

This project provides estimates and reminders only. It does not replace vehicle manuals, professional inspection, official toll statements, or actual fuel-station prices.
