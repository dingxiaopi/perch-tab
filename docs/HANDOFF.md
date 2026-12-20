# 栖点 Perch 项目交接与关键节点

最后更新于 2026-12-20。适合新开发者或新 AI 会话直接阅读。路径均相对仓库根目录，文中的状态是当次核对结果。

## 当前进度

**Chrome 开发者已选择交易者，并已提交身份资料，正在等待 Google 审核。** 这是项目负责人于 2026-12-20 确认的账号状态。尚未收到扩展商品已送审或已获批的确认。

| 事项 | 最后确认的状态 | 下一步 |
| --- | --- | --- |
| 开发者账号 | 交易者资料已提交，审核中 | 等待后台结果。若要求补件，由账号持有人在 Google 后台处理。无需重复注册 |
| 扩展测试版 | 本地 v0.9.0，Manifest V3，已通过预检，尚未正式发布 | 提交前核对后台是否已有商品、最高数字版本和当前 ZIP |
| 网站图标 | 85 个内置入口提供[微光](perch-icons.png)、[磨砂玻璃与极简单色](icon-styles.png)，原简约风格仍可选。默认微光 | 新增网站时核对小尺寸预览和品牌使用范围，补充绘图规格与测试 |
| 接口成本 | 默认天气已切换到 MET Norway、GeoNames 离线地名库和 Meteostat 小时观测。无第三方天气固定月费。空气质量暂未启用 | [天气维护与验证](WEATHER.md) · [接口成本与商用准备](API-COSTS.md)。评估应用总请求量和站点覆盖，复核榜单与图片授权 |
| 官网 | 已上线 <https://perchtab.com/>，托管在 Cloudflare Pages 项目 `perch-tab`，备用地址 [perch-tab-a6d.pages.dev](https://perch-tab-a6d.pages.dev/)。域名注册在 Spaceship，DNS 在 Cloudflare。HTTPS 与四个页面已验证。`www` 以 301 跳转到主域名。Cloudflare Web Analytics 已禁用。DNSSEC 关闭 | 2026-12-22 20:30（UTC+8）后恢复 DNSSEC |
| Chrome 商品 | 中英文素材和填写稿已备齐。商品 ID、上传、送审、公开链接均待确认 | 先检查已有商品，避免重复创建。核对隐私声明后再送审 |
| 代码 | 2026-12-20 的全部改动已提交到本地分支 `release/0.9.0`，基于 `909d483`。该分支尚未推送，本地 `main` 另比本地记录的 `origin/main` 多 1 个提交 | 负责人决定是否推送并合并到 `main`。推送前公开仓库中没有这些内容 |

**切换环境时注意**：官网、商店素材、发布脚本、隐私政策和扩展改动位于本地分支 `release/0.9.0`。推送前只克隆远端会缺少这些内容。换 AI 时优先打开原工作区，以当前 Git 状态为准。

## 下一个可执行节点

1. 等待交易者审核期间可以完成官网准备。对外推广前按[接口清单](API-COSTS.md)核对署名、联系入口及天气峰值请求量，确保网页和扩展配置一致。运行 `npm run build:public`，在本地执行 `npx vite preview --outDir dist-public --port 3021 --strictPort`。确认发布目录没有 ZIP 和开发者模式安装指引。最近一次构建和页面检查已于 2026-12-20 完成，源码再有改动时重新构建。官网域名为 `perchtab.com`，托管在 Cloudflare Pages。更新时运行 `npx wrangler pages deploy dist-public --project-name perch-tab --branch main`。
2. 正式网址为 <https://perchtab.com/>，隐私政策为 <https://perchtab.com/privacy/>。每次重新部署后，用无痕窗口分别检查首页、`/privacy/`、`/guide/#feedback` 和 `/app/`。部署到子路径时保留站点前缀。
3. 收到交易者结果后先更新上表。若通过，按[首次提交手册](../store/README.md)核对已有商品、版本、开发者联系方式、第三方素材授权和数据声明。首轮 Private 测试是建议，分发范围尚未决定。
4. 提交时记录商品 ID、版本、送审日期、可见性及提交包摘要。获批后再区分等待发布和已公开。只有公开可安装后，才将真实商品 ID 传给 `PERCH_STORE_ID` 构建官网，并检查安装按钮。

## 产品方向与交互约定

栖点是一个本地优先、无需注册的浏览器新标签页。项目负责人把首屏美感和日常使用体验放在首位。iTab 是体验参考，栖点使用自己的品牌、图标和界面。当前免费。会员、付费主题、AI 助手等只讨论过可行性，未立项或确定定价。选择交易者身份不代表已启用收费。

| 领域 | 继续开发时保留的行为 | 入口与回归测试 |
| --- | --- | --- |
| 首屏 | 中文和英文使用不同的常用网站。默认桌面包含天气、日历、热搜、一言、待办、GitHub 趋势等。修改默认值时用全新配置验证，保留已有用户布局 | [默认布局](../src/data/defaults.ts) · [首屏测试](../e2e/home.spec.ts) |
| 时间、搜索与引导 | 时钟和紧凑搜索框靠上，聚焦时不挤动组件。引导直接点亮铅笔和快捷键，避免粗外圈与反复闪烁，保留键盘焦点提示 | [引导](../src/components/shell/Onboarding.tsx) · [桌面样式](../src/styles/desktop.css) · [引导测试](../e2e/onboarding.spec.ts) |
| 天气、日历、热搜 | 搜索地名在本机完成。常用城市可收藏，过去七天按需加载附近站点气温，缺测时区分本机预报与暂无记录。年和月独立切换。多来源热搜继续使用横向标签，选中项滚动到中间 | [组件交互测试](../e2e/widget-interactions.spec.ts) |
| 倒数日 | 同一格展示公历、农历和节假日提示。切换记日方式保留实际日期，多张卡片的数据互相独立 | [日期选择器](../src/components/ui/DatePicker.tsx) · [倒数日测试](../e2e/countdown.spec.ts) |
| 添加与拖拽 | 区分桌面加号、添加面板和从组件库拖到桌面三条路径。自动与自由布局都要检查。连续拖动、取消或窗口失焦后不能留下重复加号 | [桌面网格](../src/components/shell/Grid.tsx) · [组件拖放](../src/components/overlays/widgetDrag.ts) · [添加测试](../e2e/add-panel.spec.ts) |

## 开发地图

仓库为 React、TypeScript、Zustand、Vite 和 WXT。推荐 Node.js 24、npm、系统 unzip。新环境使用 `npm ci` 和 `npx playwright install chromium`。先检查本地已有服务，端口只代表默认配置。

| 用途 | 命令或路径 | 验证要点 |
| --- | --- | --- |
| 网页版开发 | `npm run dev`，默认 [3001](http://localhost:3001/) | 与扩展共用 [App.tsx](../src/App.tsx)，不同来源的浏览器存储独立 |
| 扩展调试 | `npm run dev:ext`，或 `npm run build` 后加载 `.output/chrome-mv3/` | [扩展配置](../wxt.config.ts) · [后台](../src/entrypoints/background.ts) · [扩展测试](../e2e/extension.spec.ts) |
| 内部官网 | `npm run build:site` 后执行 `npm run preview:site`，默认 [3020](http://localhost:3020/) | `dist-site/` 含测试 ZIP 和 `app/`，用于内部试装 |
| 公开官网 | `npm run build:public`，预览见上文 | 仅部署 `dist-public/`。现有 [Pages 工作流](../.github/workflows/pages.yml) 只部署独立网页版 `dist-web/` |
| 生成商店素材 | `npm run store:assets` | 从隔离的 Chromium 生成中英文演示图，手动查看字体、动效、组件加载和敏感信息。官网预览图另在 `site/images/` |
| 完整候选版 | `npm run release:chrome` | 本地检查、测试、双站构建、打包及静态预检。不会提交商店。同版本重跑会刷新候选文件，已送审版本先归档 |

## 发布与兼容性决策

- **版本**。未正式发布阶段使用 `0.x`。当前测试版为 `0.9.0`，修复可递增至 `0.9.1`，计划首个正式版为 `1.0.0`。以根目录 `package.json` 为准。每次改版同步锁文件和官网更新日志。产品版本与存储、备份格式的版本相互独立。
- **搜索**。扩展的首页、命令面板和地址栏 `p` 模式无本机匹配时，通过 `chrome.search.query` 使用浏览器默认网页搜索。保留明确的站内搜索。导入旧引擎设置也不能改变此路径。自定义网页引擎和可选百度联想仅在网页版提供。见 [搜索配置](../src/lib/search.ts)、[搜索动作](../src/components/shell/actions.tsx) 和 [Chrome 搜索规则](https://developer.chrome.com/docs/webstore/program-policies/quality-guidelines-faq)。
- **权限**。当前只保留一项常驻网站权限 `https://uapis.cn/*`。已移除微博修改请求头规则。可选 `https://*/*` 用于用户选择的具体 HTTPS 主机，由 [siteAccess.ts](../src/lib/siteAccess.ts) 限制实际申请范围。书签、标签页与通知按需请求。新增权限时同步检查 [ZIP 预检](../scripts/check-store.mjs)、[审核说明](../store/review.md) 和 [隐私政策源文件](../src/public/privacy/index.html)。
- **本地数据**。产品曾用名 LifeTab，保留 `lifetab:` 存储键和旧备份兼容性。先看 [数据校验](../src/lib/schema.ts)、[备份](../src/lib/backup.ts)、[同步](../src/store/cloud.ts) 和 [后台通信](../src/lib/bridge.ts)。浏览器同步默认关闭。切换网页版、开发者模式版或商店版时先备份，不能假定不同来源或扩展 ID 会共享数据。
- **发布材料**。[商店文案](../store/listing.md)、[权限和测试说明](../store/review.md)、[宣传图](../store/assets/)、[官网说明](../site/README.md)、[发布与更新](../store/README.md) 各自维护。后台审核反馈只记录脱敏摘要。首次发布以后沿用同一商品 ID，数字版本必须高于已上传版本。

## 关键节点记录

### 2026-12-20 · 首次商店打包，旧版仅作历史记录

- 已有提交 `909d483` 完成首页和主要组件优化。后续工作区继续完善倒数日、加号拖动、快捷键和引导，新增独立官网、上架素材、隐私政策和本地发布流程。
- 从 `2.0.0-alpha.0` 整理为 `2.0.0`。旧测试包的数字版本也是 `2.0.0`。如果后台已经上传过同数字版本，需要先递增，不能只去掉 alpha 后缀。
- 当次完整发布检查通过，含类型检查、Lint、263 个单元测试、102 个浏览器测试和 ZIP 预检。另用隔离浏览器测试了同路径替换解压版后保留示例待办、恢复浏览器默认搜索，以及两个官网构建的主要页面和内部下载包一致性。尚未验证商店真实分发和自动升级链路。
- 一言在线接口在当次联网检查中超时，保留本地回退。自动化测试大量使用模拟数据，发布前仍需复测真实网络、权限弹窗、弱网及目标地区的第三方服务。
- 当次候选包路径为 `release/chrome-2.0.0/perch-tab-2.0.0-chrome.zip`，SHA-256 为 `e9509234b2c42f66ee2ccd36e8699e37e99d0c5dc5ff89bae51167c8b646845d`。这是本地构建记录。构建目录被 Git 忽略，重建后按旁边的 `SHA256SUMS` 核对新文件。
- 项目负责人确认已选择交易者并提交资料，等待 Google 审核。未记录任何身份或付款材料。

### 2026-12-20 · 发布前版本改为 0.9.0

- 负责人希望在正式发布前使用 0.x。现有功能已进入上架测试，选择 `0.9.0`。保留旧的 `2.0.0` 本地构建作为历史记录。后续测试和首次上传使用新包，先核对商店是否已有更高版本。
- 同步 npm 版本、官网更新日志、商店手册。发布预检增加双站页脚和最新更新日志版本比对。交易者审核进度未变。
- 本次 `npm run release:chrome` 通过，含 263 个单元测试、102 个浏览器测试。已从最终 ZIP 解压加载，验证扩展及两个网页版的「关于」均显示 0.9.0，内部官网下载与发布 ZIP 一致，公开版不提供 ZIP。
- 当时测试包为 `release/chrome-0.9.0/perch-tab-0.9.0-chrome.zip`，SHA-256 为 `d71d5e7f75c8ca906bcee3fc65bb147a0ef26e6b0910e275ee371907f1ba4783`。下次改版或送审前重新核对实际包。

### 2026-12-20 · 送审前复核

- 已重新核对 0.9.0 候选包的 SHA-256，与发布记录一致。商店后台进展仍以账号持有人的最新确认为准。
- 当时需要确认天气服务授权。旧版[天气请求](../src/lib/weather.ts) 使用 Open-Meteo 免费端点，[天气详情页](../src/widgets/panels/WeatherPanel.tsx) 已有来源文字。根据[服务条款](https://open-meteo.com/en/terms)及[署名说明](https://open-meteo.com/en/pricing)，需按实际用途核对免费接口适用性和署名。若用于商业产品、推广、订阅或广告，应先取得适用的授权或更换服务。Chrome 交易者身份与第三方接口授权分别判断，当前未确认商业授权。
- 目前可独立推进公开隐私政策托管、支持渠道测试和候选源码归档。自有域名和先做 Private 测试是可选方案。送审时使用无登录可访问的政策地址，并与实际处理的数据和后台申报逐项核对。

### 2026-12-20 · 第三方接口及素材使用范围初查

以下是核查建议，尚未改动功能或购买授权。上线或引入付费项前核对当时条款、实际用途与授权凭据，分别判断接口访问和返回内容的使用权。

- 优先处理两项素材用途。[Apple Search API](https://performance-partners.apple.com/search-api) 的应用图标限商店推广等指定使用场景，旧版 AppStorePicker 将图标保存为快捷方式图片。[微软服务协议](https://www.microsoft.com/en-us/servicesagreement) 对必应图片规定个人非商业用途，产品集成需另查授权或适用例外。缺乏授权时建议停用这两个在线入口，保留用户已有数据、本机网站图标、上传、渐变和动态壁纸。
- [UAPI 协议](https://uapis.cn/docs/getting-started/privacy-policy) 允许商业应用集成并要求合理注明来源，限制直接转售和作为收费服务再次提供。保留中文热榜来源，规划付费时先书面确认，第三方原始内容另计。[Frankfurter](https://frankfurter.dev/) 支持商业产品，特定数据提供方条款仍适用。[Unsplash 许可](https://unsplash.com/license) 适用于相应免费图片，逐图核验来源和用途。
- [一言](https://developer.hitokoto.cn/sentence/) 有大流量授权要求，[语句库](https://github.com/hitokoto-osc/sentences-bundle) 说明原文版权归属不一。[趋势组件](../src/lib/trending.ts) 依赖[第三方 JSON 快照](https://github.com/chenrongjian/github-trending-data)，与热搜组件使用的 GitHub 官方 API 分开评估。还需核实 Hacker News 搜索服务、网页版百度联想和 Google 图标接口的使用范围。

### 2026-12-20 · 减少接口依赖，保留天气切换能力

- 目标是尽可能保持第三方 API 固定月费为零，给后续商业化留出选择。未开通付费服务、部署后端、送审或上线。默认包用于非商业评估，商业发布方式仍待决定。见[成本清单与构建方式](API-COSTS.md)。
- 移除运行时的一言、Apple 图标搜索、必应每日壁纸和镜像请求。保留用户收藏、已存图标，旧版必应迁移到渐变轮换。原有在线风景图库仍联网。更新中英文提示、隐私与审核说明，并在 ZIP 预检查找已移除的接口。
- 天气保留预报、历史七天、空气质量和城市搜索。商业模式无授权源时改用番茄钟补位，旧天气卡片保留手动网站入口。接入其他来源需兼容三个只读接口。热榜详情标注 UAPI。跨标签页合并请求，失败时自动刷新冷却 90 秒。
- 通过完整发布检查，含类型检查、Lint、266 个单元测试、106 个浏览器测试与 ZIP 预检。解压最终包加载进 Chromium，核对两个网站预览和下载一致性。另以独立构建验证关闭天气和模拟兼容源失败时均未请求免费天气接口。尚未接入真实商业网关。
- 本地测试包仍为 `0.9.0`，路径 `release/chrome-0.9.0/perch-tab-0.9.0-chrome.zip`，SHA-256 为 `efd5fb292df3d9b486ebefaefeff8e3bd99cd40c0553b26c6c87f4743148beed`。同版较早的摘要仅供追溯。切换发布模式前核对商店截图、权限、隐私和功能描述。账号状态未更新。

### 2026-12-20 · 天气接口国内实测

- [报告与逐站记录](weather-20261220.md)。上海联通直连 31 个站点，MET Norway 和 Open-Meteo 均成功，独立请求中位数分别为 706 和 1186 毫秒。Chromium 扩展源另测 16 对均成功，首连波动较大。
- 北京时间 18:00 机场实况对照，气温平均绝对误差分别为 1.44°C 和 1.35°C。单次同期估计无法代表长期预报质量。该次实测未切换数据源，切换结果见下一条。后续建议增加电信、移动线路与多日提前预报验证。

### 2026-12-20 · 默认天气切换至 MET Norway，城市搜索离线化

- 已按负责人要求切换插件和网页版的默认预报服务，移除运行时 Open-Meteo 请求。城市搜索使用 36,962 条地名，输入时不调用第三方接口。沿用用户收藏和已选城市。预报缓存遵守 Expires，使用城市本地时间，日出日落在设备上计算。沿用原有权限，无新增主机权限。
- 点击过去七天时按本机站点索引匹配 50 公里内的附近站点，按需加载 Meteostat 小时数据，仅汇总 METAR 气温观测。缺失时标注本机预报或暂无记录。未开通有超额费用的空气质量接口。详见[天气说明](WEATHER.md)和[使用成本](API-COSTS.md)。本次覆盖此前关于默认测试源和商业构建自动关闭天气的说明。
- 完整发布流程通过，含类型检查、Lint、274 个单元测试、107 个浏览器测试、中英文宣传图、两个官网构建和 ZIP 预检。隔离 Chromium 从最终包直连上海预报与 ZSSS 历史文件，七天中有三天取得有效站点观测。站点断网测试确认本机预报和缺失状态分开显示。两个网站的版本与下载行为均已核对。
- 当时本地测试包为 `release/chrome-0.9.0/perch-tab-0.9.0-chrome.zip`，SHA-256 为 `5cfc325efea27a8cbe622c73f1d499a1e1f76d5f1b61962e4788de9815bd35c4`。同版本旧摘要仅作记录。尚未上传商店、部署官网或购买服务。公开推广前复核总请求量、来源标识和支持入口。无设备级别的总流量保证，需提前规划缓存代理。

### 2026-12-20 · 微光网站图标

- [微光绘图规格](../src/data/perchMarks.ts)与[本地 SVG 渲染](../src/lib/perchIcons.ts)供桌面、文件夹、设置预览、网址导航及本地图标库共用。85 个入口均可离线显示。部分沿用 Simple Icons 路径，部分用栖点绘制的图形表达网站用途。没有恢复 Apple 搜索、添加网络权限或引入在线图标服务。品牌使用范围仍需在公开推广前核对。
- 设置中的“大图标”改为“微光”，继续使用存储值 `app`，`glyph` 仍对应“简约”。自动模式按网址识别站点。自选图片、文字、底色与原有本机图标包优先。手动从库中选择时保存当次图片，后续改版不会改写已保存的图标。
- 类型检查、ESLint、276 个单元测试、108 个浏览器测试与上架预检通过。刷新中英文商店素材、官网首页和工作页截图。将新 ZIP 解压加载到隔离 Chromium，验证扩展与两份官网的网页版在断开外网时各有 10 个首页快捷方式成功解码，内部版下载与当前 ZIP 一致。
- 本地测试包仍为 `release/chrome-0.9.0/perch-tab-0.9.0-chrome.zip`，SHA-256 为 `5e77ff2c1532bcf411b82831846ba609a95f5757e4dcb595a41aab73dcad887d`。未上传商店或部署官网。新增站点时先在 `src/data/sites.ts` 登记，按需更新品牌路径或绘图规格，再运行 `npx vitest run src/lib/perchIcons.test.ts`。

### 2026-12-20 · 磨砂玻璃与极简单色

- 「设置 → 图标布局」支持四种实时预览。新增[磨砂玻璃](perch-glass.png)和[极简单色](perch-mono.png)。两张图来自隔离的 Chromium 扩展，联网组件使用示例数据。
- 设置值新增 `glass` 与 `mono`，保留默认 `app`（微光）和原有 `glyph`（简约）。[图标渲染](../src/components/shell/SiteIcon.tsx)使用本地 SVG 遮罩和 CSS 材质，文件夹及添加面板中的自动图标一起切换。两种新风格遇到未收录标志用站名首字，自选底色、文字和图片不跟随。手选图库图片继续保存微光图像。
- 新增多色图形时在 [perchMarks.ts](../src/data/perchMarks.ts) 按需设置单色路径或用 `inlay` 镂空，检查浅色壁纸和小尺寸下的识别度。保持公开版离线渲染，无需新增权限。
- 通过类型检查、ESLint、281 项单元测试、108 项浏览器测试和商店预检。已验证刷新、备份恢复、跨标签页、模拟云同步和手动图标保留。在隔离 Chromium 加载解压包，另在两份官网的网页版验证首页 10 个入口切换两套新样式，外部网络已拦截。
- 本地更新 `release/chrome-0.9.0/perch-tab-0.9.0-chrome.zip`，SHA-256 为 `a24311c18ff117798e67863d90686cb8f2dd8ae23a48b92b52c657e980780dbf`。未上传商店或部署官网。

### 2026-12-20 · 注册官网域名并添加 Cloudflare 免费区域

- 用户确认已在 Spaceship 购买 `perchtab.com`。注册与续费留在 Spaceship。Cloudflare 后台显示 Free、等待更新名称服务器，分配 `micah.ns.cloudflare.com` 和 `paloma.ns.cloudflare.com`。恢复操作时以当前区域面板为准。
- 接入前核对到 `launch1.spaceship.net` 和 `launch2.spaceship.net`，Spaceship 自定义记录为零，DNSSEC 已开启。Cloudflare 扫描到两条根域名 A 记录。HTTP 实测为 Spaceship 默认停放页，正式部署时按托管平台要求替换这两条记录。切换前检查旧 DS 缓存，激活后按[官方接入步骤](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/)重新配置和验证 DNSSEC。未部署官网、未转移注册商。

### 2026-12-20 · 暂停 DNSSEC，原切换计划已由下一条记录取代

- 经用户确认，于 20:16（UTC+8）在 Spaceship 禁用 `perchtab.com` 的 DNSSEC。20:16:35 起，抽查三台 .com 权威服务器已无 DS。Verisign RDAP 显示未签名委派，Google、Cloudflare 公共解析可返回两条停放页 A 记录，分配的两台 Cloudflare 权威服务器也返回相同地址。
- .com 权威 DS 原 TTL 是 86400 秒。先前 Google 公共解析返回的 21600 秒不代表所有缓存。名称服务器仍指向 Spaceship，暂未恢复 DNSSEC。已安排本机 Codex 在次日约 20:27（UTC+8）继续，执行依赖本机在线、Codex 运行及后台登录状态。
- 恢复时核实现状，最早于 2026-12-21 20:20（UTC+8）切换到上一条记录的 Cloudflare 服务器。待区域激活、Cloudflare 签名生效且旧 NS 委派缓存过期后，使用 Cloudflare 新提供的参数在 Spaceship 发布 DS，验证公网解析和签名。原 .com 委派 NS TTL 172800 秒。切换和恢复完成前不能标记为已接入或 DNSSEC 已恢复。

### 2026-12-20 · 已切换 Cloudflare 名称服务器

- 按用户明确要求提前切换。20:23（UTC+8）在 Spaceship 保存 Cloudflare 指派的 `micah.ns.cloudflare.com` 与 `paloma.ns.cloudflare.com`。Spaceship 成功提示、.com 父区权威 NS 和 Verisign RDAP 均确认新委派。注册与续费仍留在 Spaceship。官网未部署。
- 已向 Cloudflare 提交激活检查。20:24 抽查 Cloudflare 公共 DNS 已返回新 NS，Google DNS 仍有旧 NS 缓存，两者均能解析根域名。切换时旧 DS 缓存未完全到期，个别网络可能短暂验证失败。目前不重复提交名称服务器。
- 原自动切换任务已改成检查激活并恢复 DNSSEC。旧 NS 委派 TTL 为 172800 秒，2026-12-22 20:30（UTC+8）后核对委派和区域状态，在 Cloudflare 启用签名，验证后将匹配的 DS 添加至 Spaceship。完成后验证公网解析并停止任务。需本机在线、Codex 可运行及后台登录状态。

### 2026-12-20 · 公开版官网本地构建与域名状态复核

- 运行 `npm run build:public` 重新生成 `dist-public/`，共 155 个文件，约 4.7 MB，版本 0.9.0，类型检查通过。未设置 `PERCH_STORE_ID`，安装按钮显示「Chrome 版即将上线」。目录内没有 ZIP，首页没有开发者模式指引，隐私政策与源文件一致。使用帮助的常见问题中有一句测试版更新说明提到开发者模式，未改动。
- 在本机 Chromium 打开首页（桌面与手机宽度）、`/privacy/`、`/guide/#feedback` 和 `/app/`，均返回 200，无脚本错误、失效站内链接或横向溢出，首页大图预览可用。检查时拦截了外部网络，未验证天气、热搜等真实接口。本次未重跑单元测试、完整浏览器测试和商店预检，扩展候选包未改动。
- 20:36 至 20:39（UTC+8）复核域名。.com 父区、Cloudflare、Google 和阿里公共 DNS 均返回新名称服务器。根域名解析到 Cloudflare 代理 IP，据此推断区域已激活，尚未在后台确认。HTTP 返回 Spaceship 停放页，HTTPS 从本机直连和经代理均超时，原因待查，可能是证书仍在签发。`www` 无解析记录。父区无 DS，Cloudflare 未返回 DNSKEY，DNSSEC 仍为关闭。
- 下一步由负责人选定托管平台，再部署 `dist-public/`、替换停放页的两条 A 记录、补充 `www` 跳转并复查 HTTPS。本次未部署，未修改 DNS。

### 2026-12-20 · 官网部署到 Cloudflare Pages，正式域名待切换

- 经负责人同意，用 Wrangler 直接上传 `dist-public/` 的 155 个文件到新项目 `perch-tab`，生产分支名为 `main`，未连接 Git 仓库，推送代码不会自动部署。内容来自含未提交改动的工作区。当前地址为 <https://perch-tab-a6d.pages.dev/>。新版 Wrangler 默认将新建项目转到 Workers，本次创建时使用 `--force` 保留 Pages，后续部署无需该参数。
- 四个页面的线上 HTML 与本地构建一致。在 Chromium 打开首页（桌面与手机宽度）、`/privacy/`、`/guide/#feedback` 和 `/app/`，均返回 200，无脚本错误、坏图或横向溢出。网页版首屏的天气、热搜和 GitHub 趋势从本机网络取得真实数据。其他地区和弱网未测。
- Cloudflare API 显示 `perchtab.com` 区域于 20:25（UTC+8）激活。域名已添加到 Pages 项目，等待 DNS 指向和验证。当前 Wrangler 登录无 DNS 读写权限，停放页的两条 A 记录未改动，需在后台替换。正式域名可用前不要将其填入商店后台。

### 2026-12-20 · perchtab.com 正式上线

- 经负责人同意，在 Cloudflare 后台删除根域名两条 Spaceship 停放页 A 记录（`54.149.79.189`、`34.216.117.25`，均为已代理、TTL 自动），新增已代理的 CNAME，`@` 指向 `perch-tab-a6d.pages.dev`。当时区域内没有其他 DNS 记录。20:56（UTC+8）HTTPS 返回官网，20:57 Pages 域名状态为 active。此条取代上一条中的待切换状态。
- 在 Chromium 打开正式域名的首页（桌面与手机宽度）、`/privacy/`、`/guide/#feedback` 和 `/app/`，均返回 200，无脚本错误、坏图或横向溢出，天气、热搜和 GitHub 趋势取得真实数据。四个页面用 curl 取得的 HTML 与本地构建一致。HTTP 会跳转到 HTTPS，证书有效。仅从本机网络验证。
- 浏览器访问正式域名时，四个页面均加载 `static.cloudflareinsights.com` 的脚本，为 Cloudflare Web Analytics 在边缘注入，源码和 `pages.dev` 地址没有。填写商店隐私申报前，需关闭该功能或在隐私政策中说明。尚未更改。

### 2026-12-20 · www 跳转到主域名

- 按负责人要求，在 Cloudflare 新增已代理的 CNAME，`www` 指向 `perchtab.com`，并部署单一重定向规则 `www to root`。规则将 `http*://www.perchtab.com/*` 以 301 转到 `https://perchtab.com/${2}`，保留查询字符串。部署时后台提示 `http` 缺少代理记录，是对通配符的误判，已忽略，未新建其他记录。
- 21:09（UTC+8）验证 HTTP 与 HTTPS 的 `www` 均跳转到主域名，路径和参数保留，证书有效。规则刚部署时 HTTP 曾短暂返回 522，随后恢复。Web Analytics 自动注入仍未更改，等待负责人决定。

### 2026-12-20 · 关闭 Cloudflare 访问统计

- 经负责人同意，在 Cloudflare `perchtab.com` 的「速度 → 真实用户监视」中完全禁用 RUM，后台显示此区域已禁用。此条取代前两条中待决定的状态。同账号其他站点的设置未改动。
- 21:16（UTC+8）起，Chromium 连续两轮打开首页、`/privacy/`、`/guide/` 和 `/app/`，均不再加载 `static.cloudflareinsights.com`，也不再请求 `/cdn-cgi/rum`，与隐私政策中未接入行为分析工具的说明一致。以后若重新启用，需先更新隐私政策和商店隐私申报。

### 以后如何接续

完成关键节点时先更新顶部日期、当前进度和下一步，再按下面格式追加。若仅有推测，写明待确认。遇到审核退回时保留原因、修复位置、回归用例和再次提交结果。

```text
YYYY-MM-DD · 节点名称
结果与依据（用户确认、提交号、后台状态或本地检查）
做出的决定、原因和影响范围
验证结果与尚未验证的部分
下一步、依赖和负责人
```
