# 栖点 Perch v0.9.9 上架合规检查

2026-12-24 · 首次送审前检查 · **建议暂缓送审，先修复以下四项。** 这是对本地候选版的判断，Google 尚未给出商品审核结果。交易者身份仍在审核，需单独跟进。

检查对象为 `codex/text-tools` 工作区（含未提交修改）生成的 `release/chrome-0.9.9/perch-tab-0.9.9-chrome.zip`，SHA-256 为 `10c76ef00896cbd231f3bd39bb417ae12d0a908a44fcb5d6bbe451102c7f0d5a`。不涵盖后续构建。本轮仅检查，未改动产品、商店材料、线上站点或商店后台。

> 后续进展见[项目交接记录](HANDOFF.md)中的 v0.9.11 复检及[新版迁移说明](../store/README.md)。下文保留旧版行为，部分旧路径已调整或删除。

## 送审前建议修复

### 1. 在联网前确认恢复的自定义来源

**已复现。** 在独立 Chromium 中解压加载上述 ZIP，从「设置 → 数据」导入一份含日程、RSS、自定义 JSON、热搜榜的测试备份。实际主机授权列表只有 `https://uapis.cn/*`。没有点击连接按钮，浏览器向四个配置的测试站点都发起了请求，允许跨域读取的模拟 JSON 还显示到了桌面。所有测试请求均在浏览器内拦截，未向外发送备份内容。

首次添加时有 [allowSite](../src/lib/siteAccess.ts#L16) 检查。[恢复](../src/store/restore.ts#L9)后重新加载配置，自动刷新直接进入 [RSS](../src/widgets/rss/data.ts#L51)、[日历](../src/store/calendars.ts#L36)、[JSON](../src/lib/customData.ts#L121) 和 [热榜](../src/lib/hot.ts#L134) 的请求路径。Chrome 对普通跨域请求和额外主机权限的处理不同，不能依靠缺少权限阻止发出请求。[Chrome 跨域请求说明](https://developer.chrome.com/docs/extensions/develop/concepts/network-requests)

- 建议将导入或同步带来的新来源标为待确认。展示主机名，不展示令牌。用户点「连接」后再按主机申请权限。对已有配置每次联网前核验授权，撤权后停止请求。处理跨站重定向，避免直接跟随到未确认的主机。保留旧版配置和离线缓存。
- 验收时从全新配置导入，分别检查首次打开、刷新、切换标签、手动重试、拒绝和撤权。未确认时应为零请求，确认一项只访问对应来源。测试同时覆盖允许和拒绝跨域的响应。当前回归用例只验证了[首次添加自定义数据时拒绝授权](../e2e/extension.spec.ts#L405)。

### 2. 减少明文敏感数据，划清同步和导出范围

**已复现。** 用无敏感信息的标记测试，四种完整来源地址和搜索词在本机存储及导出的 JSON 中均能直接读到。[自动快照](../src/lib/snapshots.ts#L46)复用[完整备份](../src/lib/backup.ts#L24)，日常最多 7 份、变更前最多 3 份。[同步代码](../src/store/cloud.ts#L137)还会在用户开启同步后包含热榜自定义地址。RSS、日历、独立 JSON 和搜索历史未进入这条同步路径。同步编码采用压缩和 Base64，代码没有为这些字段另做加密，未评估操作系统或浏览器底层磁盘保护。

- 优先让带凭据的来源与普通设置分开。建议热榜地址退出同步，历史同步副本需制定不丢数据的迁移和清理方案。导出前提示包含的类别，默认排除私密地址和搜索记录，完整备份可另选加密导出。排查快照、缓存、旧备份导入与删除路径，避免只过滤主配置。
- 确认需要长期保留的私人内容如何保护，覆盖便签、常用文本、任务、日历缓存及后台索引。敏感凭据优先不落盘，确须持久化时使用成熟的加密存储方案并验证恢复路径。官方 FAQ 明确涉及静态保护，不能仅凭「保存在本机」判定满足要求。[用户数据 FAQ 第 3、8、9 项](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) · [Chrome 存储建议](https://developer.chrome.com/docs/extensions/reference/api/storage)
- 验收时使用不同的虚构标记核对导出、快照、缓存和解码后的同步数据。旧备份继续可读，清除本机后不应从快照恢复出已清除的内容。不要把真实订阅地址写入日志或测试。

### 3. 对齐商店介绍、界面、线上隐私政策和后台申报

**已确认。** [中英文介绍](../store/listing.md)写了稍后读和管理标签页，缺少本机最近关闭页面、工作区读取与关闭标签、选中文字转待办等具体说明。[有限使用规则](https://developer.chrome.com/docs/webstore/program-policies/limited-use)要求将使用浏览活动的功能显著写在商店页和界面内。[线上隐私政策](https://perchtab.com/privacy/)在检查时缺少[包内新版](../src/public/privacy/index.html)的书签导入后同步、常用文本和文本工具说明。

- 建议在商店详细说明靠前位置加入下面两段，按实际保留的功能调整。同步前列出数据类型和服务方，导出前提醒文件含私人内容。使用与后台一致的中英文说明。[披露要求](https://developer.chrome.com/docs/webstore/program-policies/disclosure-requirements)
- [搜索框](../src/components/shell/SearchBox.tsx#L150)默认记录最近 12 条已提交搜索，可关闭和清除。文案写清默认行为。默认桌面打开即请求天气和榜单，说明发送的是预设或选定城市的坐标、榜单类别和服务可见的网络信息。设备定位另需用户操作和授权。网页翻译会把待翻译的文字放入目标网址，应在跳转前可见。
- 后台重点核对位置、网页记录、网站内容、用户活动。对输入内容、个人身份信息、通信和身份验证信息，逐项对照当前字段定义与最终实现，尤其注意私人订阅链接。没有实际查看后台勾选情况，不能代签或假定全部为否。[隐私字段说明](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy) · [审核填写稿](../store/review.md)
- 修复后先更新包内与线上政策，用[发布手册](../store/README.md)的比对命令复核生产页面，再检查后台链接和申报。

**中文建议稿**

> 你可以把当前网页的标题和网址存到桌面、项目或稍后读，也可以把选中的文字转为待办。授权后，工作区可以读取当前窗口的标签页标题和网址，按你的操作保存、打开或关闭标签页。「最近关闭」仅在面板打开时读取本机最近关闭的网页和窗口，供你恢复，不另存或上传这份列表。

**English draft**

> Save the current page title and URL to your desktop, a project or your reading list, or turn selected text into a task. With your permission, workspaces read tab titles and URLs in the current window to save, open or close tabs at your request. The Recently Closed panel reads recently closed pages and windows on this device only while open. Perch does not save or upload that list.

### 4. 补齐随包分发的第三方许可

**已确认。** [credits.txt](../src/public/credits.txt)已包括天气数据、SunCalc、时区库和 uqr。最终包里没有找到 React、Lucide 等依赖要求随附的版权和许可声明。构建压缩后也没有保留相应声明。参见 [React 许可](https://github.com/react/react/blob/main/LICENSE) 和 [Lucide 许可](https://lucide.dev/license)。

- 按实际打入产物的依赖生成许可清单，核实 React、React DOM、Scheduler、Lucide 及 Feather 来源、Zustand、clsx、lunar-javascript、Motion 系列及其他传递依赖。用锁定版本的许可原文，保留已有署名。把文件纳入扩展和公开网页版，在 ZIP 预检中检查代表性声明。
- 另行确认 12 张 [Unsplash 图片](../src/data/wallpapers.ts#L182)、品牌图标、[GitHub 趋势快照](https://github.com/chenrongjian/github-trending-data)和中文榜单上游的使用范围。此次未确认逐项授权，不能据此断言侵权。[UAPI 协议](https://uapis.cn/docs/getting-started/privacy-policy)区分接口集成和上游内容权利。无法确认时可先停用相应来源。

## 两项需要产品决策的风险

1. **单一用途。** [工具栏弹窗](../src/components/popup/Popup.tsx#L37)除保存网页，还可操作待办、查看今日安排和控制番茄钟。Google 对新标签页扩展的工具栏要求较严。建议首版将工具栏收敛为打开栖点或直达对应的新标签页面板，保留桌面内的组件。同步复核右键菜单、地址栏关键字和项目切换是否都直接服务于桌面。尚无 Google 认定违规的反馈，无需仅因组件多就删除全部工具或游戏。[单一用途与工具栏 FAQ](https://developer.chrome.com/docs/webstore/program-policies/quality-guidelines-faq)
2. **权限撤回。** [最近关闭](../src/lib/closedTabs.ts#L22)同时申请 tabs 和 sessions，点击「撤回授权」只移除 sessions，tabs 可供工作区继续使用。建议明确写成「停止读取最近关闭记录」，说明共享权限，在没有其他使用场景时一并撤销，或另提供工作区权限管理。英文默认桌面不使用中文热榜，评估将 UAPI 改为首次启用时授权，并为拒绝提供可用的替代界面。无须直接删除可选 HTTPS 范围，Chrome 支持在运行时按具体主机申请。[最小权限](https://developer.chrome.com/docs/webstore/program-policies/permissions) · [可选主机权限](https://developer.chrome.com/docs/extensions/reference/api/permissions)

## 本轮核验通过及边界

- 候选包 SHA-256 校验通过。MV3 只覆盖新标签页，6 项固定 API 权限、4 项可选 API 权限、1 个固定主机及可选 HTTPS 主机范围。未发现内容脚本、history 权限或默认搜索设置覆盖。通用网页搜索走 Chrome Search API，站内搜索由用户选择。[搜索规则](https://developer.chrome.com/docs/webstore/program-policies/quality-guidelines-faq)
- 检查包内脚本与主要联网路径，未见远程脚本、下载执行逻辑或远程 WebAssembly。榜单、天气、RSS 与自定义 JSON 按数据处理。[MV3 代码要求](https://developer.chrome.com/docs/webstore/program-policies/mv3-requirements)
- 重新运行 `npx playwright test e2e/extension.spec.ts`，15 项通过。授权用例部分依赖预授权副本或模拟拒绝，未验证用户实际看到的 Chrome 权限对话框、真实跨设备同步或商店安装升级。
- 全新 ZIP 解压加载后，拦截首页最初约 2 秒的 HTTP(S) 请求。中文为 MET Norway 和 UAPI，英文为 MET Norway 和 Hacker News 的 Algolia 接口。记录中未见 Cookie 或 Referer。此观察限于默认布局和短时窗口。天气服务按应用总流量计算，扩大分发前核对预计峰值和服务标识。[MET Norway 条款](https://api.met.no/doc/TermsOfService)
- 账号持有人仍需在后台核对交易者结果、公开联系方式、分发地区和数据声明。发布前再跑完整回归与 ZIP 预检，记录新的版本和摘要。不能将本次通过的测试结果直接套用到修改后的构建。
