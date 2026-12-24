# 栖点的第三方接口成本与商用准备

2026-12-20 核对。当前本地测试版无需购买第三方 API 套餐。目标是保持基础桌面的固定 API 月费为零，避免用不断增长的请求量支撑付费功能。域名、托管、商店注册、支付和未来自建服务的成本单独估算。

## 发布判断

默认构建已改为 MET Norway 预报、GeoNames 本地城市搜索和 Meteostat 历史观测。三个来源均无需付费密钥。保留来源和许可说明，在公开推广前评估全体用户合计的峰值流量。旧版 Open-Meteo 免费托管接口有[非商用限制](https://open-meteo.com/en/terms)，默认构建和故障回退均不再访问它。

**建议首发策略**。保留天气，先不接入有超额费用的空气质量接口。付费方向优先考虑原创主题、桌面模板、批量整理和高级本地自动化。热榜与第三方数据留在基础功能中，暂不售卖数据、榜单访问权或接口额度。以上付费项仅是建议。

| 功能 | 当前处理 | 商业发布前的动作 |
| --- | --- | --- |
| 日历、倒数日、待办、番茄钟、便签、基础搜索 | 核心逻辑在本机。扩展网页搜索交由浏览器，手选站内搜索访问所选网站 | 维持基础体验。用户配置的日历、JSON 与热榜地址遵循各自服务条款 |
| 一言、内置图标、默认渐变轮换 | 中文古诗词、英文自写短句、本地矢量路径。从旧必应壁纸迁移到渐变轮换。原有一言收藏和已存图标保留 | 不打包第三方应用图标包。品牌商标及用户自选素材另行判断。参考 [Apple 图标使用限制](https://performance-partners.apple.com/search-api) 和 [微软服务协议](https://www.microsoft.com/en-us/servicesagreement) |
| 天气、历史与地名 | 默认 MET Norway、Meteostat 与离线 GeoNames。天气面板和城市选择中附署名。空气质量暂未启用 | 见[数据来源、使用限制与更新步骤](WEATHER.md)。关注总体流量和历史站点覆盖，按需部署缓存代理 |
| 中文热搜 | 扩展需用户主动连接 uapis.cn 才会请求榜单，可在「设置 → 数据」撤回。[UAPI 协议](https://uapis.cn/docs/getting-started/privacy-policy)允许商业应用集成，详情页标注来源。免费额度和上游可用性可能变化 | 核对各平台内容权利。禁止封装转售，将服务作为收费服务的一部分再次提供前须取得书面许可。额度不够时优先降低频率或暂停来源 |
| GitHub、Hacker News | 热搜中的 GitHub 使用[官方 API](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service)，Hacker News 使用 [Algolia](https://hn.algolia.com/api)。独立 GitHub 趋势组件读取[第三方快照](https://github.com/chenrongjian/github-trending-data) | 分别核对接口、快照与内容的使用范围。未确认授权的来源先下线或换为经确认可用的来源。仓库搜索的总星数不能当作趋势周期增量 |
| 汇率 | [Frankfurter](https://frankfurter.dev/) 允许免费商用，当前使用 v1 接口 | 单一提供方的原始汇率另查其条款。迁移新版接口前核对基准货币、日期、缺失币种与响应格式 |
| 在线风景图、网页端网站图标和搜索联想 | 风景图仍访问 Unsplash。网页版有 Google 网站图标和可选百度联想。Chrome 扩展用浏览器图标且关闭在线联想 | 按 [Unsplash 许可](https://unsplash.com/license)逐图核实来源和使用场景。网页端第三方功能另核实条款，未确认可用时用文字图标、关闭联想 |

## 天气构建开关

[构建配置](../weather.config.ts)同时用于 Vite 与 WXT。切换后重新构建扩展和官网，并核对页面、商店描述、隐私政策和截图。

| 环境 | 行为 |
| --- | --- |
| 未指定变量或 `PERCH_WEATHER=met` | 默认使用 MET Norway 预报和 Meteostat 历史。旧变量 `PERCH_COMMERCIAL` 不再参与选择 |
| `PERCH_WEATHER=off` | 新用户首屏用番茄钟补位。旧布局保留天气网站的手动入口。待机页不查天气 |
| `PERCH_WEATHER=https://weather.example` | 兼容原有自建 HTTPS 网关协议。按来源隔离缓存，服务不可用时不回退到第三方预报 |

默认运行 `npm run release:chrome`。若仅验证禁用天气的独立构建，可在独立工作区运行 `PERCH_WEATHER=off npm run build`。兼容网关模式需要支持扩展和网页的跨域读取，提供与[既有天气模型](../src/lib/weather.ts)匹配的 `/v1/forecast` 和 `/v1/air-quality`。网关模式下历史由网关提供。城市搜索始终在本机完成。兼容网关并非原样转发 MET Norway 数据的代理，接入代理时需同步适配协议和署名。

## 请求控制与回归

- MET 预报每 5 分钟检查缓存，遵守服务端 Expires，未提供有效过期时间时缓存 30 分钟。历史七天按城市当地日期缓存 6 小时。中文热搜等榜单默认 10 分钟，独立 GitHub 快照 1 小时，RSS 订阅直接读取用户填写的网站，30 分钟更新一次，汇率 6 小时。
- 使用同源缓存和浏览器 Web Locks 合并自动刷新，失败时保留旧数据，90 秒内跳过自动重试，有刷新入口时可手动重试。不同用户或设备之间无法共享本机缓存。服务商仍可能按整个应用限流。
- [商店预检](../scripts/check-store.mjs)拦截旧版 Open-Meteo、一言、Apple 图标和必应每日壁纸接口回流。项目内可选的历史图标下载脚本不参与常规构建。
- 增加新的联网组件前记录数据来源、发送字段、免费额度、授权范围、缓存周期、失败时的体验和退出方式。上线前复核最新条款，不自动开通付费套餐。
