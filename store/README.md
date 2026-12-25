# 栖点 Chrome 发布与更新

此目录是后台填写材料。**只上传发布目录里的 Chrome ZIP**，文案、截图和官网产物分别使用。项目的 Git 推送、构建和下列命令都不会向商店提交版本。

## 本地准备

使用 Node.js 24、npm 及系统 unzip。先运行 `npm ci` 和 `npx playwright install chromium`。在仓库根目录运行以下命令。

- `npm run store:assets` 在界面改动后重拍中英文演示图和官网预览图，用原有品牌矢量和官网插画生成宣传素材。检查字体、图片与联网组件。若更换图标源，请把生成的 `store/assets/icon.png` 同步到 `src/public/icon/128.png`。
- `npm run release:chrome` 运行类型检查、Lint、单元测试、浏览器测试、打包、官网构建和 ZIP 预检。输出 `release/chrome-版本号/`。请保存曾经提交的文件和 SHA256SUMS，同一版本重新构建会刷新当前候选文件。
- 修改商店材料后可单独运行 `npm run store:check`。它校验已生成的 ZIP、权限白名单、部分远程代码标记、文案长度、素材尺寸及网站包的一致性，不代替浏览器测试和官方审核。

## v0.9.11 迁移和复检

- 升级前关闭其他栖点标签页，在旧版保留一份备份并妥善保管。旧版 JSON 可能含私人地址。新版扩展首次加载会加密已有组件数据、项目和相关缓存，需有足够存储空间。旧版无法直接读取新格式，请勿在同一配置中直接降级。
- 跨配置迁移时，在新版「设置 → 数据」选「加密备份」并单独保管密码。普通 JSON 仍含项目、网址、便签和待办，排除了搜索记录、常用文本和自定义数据源。两种文件均不含本地壁纸和日历文件。请用虚构数据试验恢复。
- 用全新配置和旧版升级配置分别确认新标签、工具栏、右键保存和默认搜索。导入测试备份后，在联网记录中确认 RSS、日程、自定义 JSON 和热榜未自动访问。逐个连接，检查拒绝、刷新、跨标签页与「设置 → 数据」撤权。来源需填写最终 HTTPS 地址，重定向会被阻止。
- 扩展首次使用中文热榜时申请 uapis.cn 权限。验证真实授权对话框、操作系统通知、两台设备的可选同步和商店更新。发布前对照 [接口与素材清单](../docs/API-COSTS.md) 确认内容使用范围，核实线上隐私页与本地版本相符。

## 首次上架准备清单

交易者身份审核期间可以在本地完成打包和材料核对。后台显示可上传和发布名额，并不能证明认证已通过。核对[交易者认证说明](https://developer.chrome.com/docs/webstore/program-policies/trader-verification-faq)和后台提示，尤其留意哪些联系信息将公开。账号持有人自行核实，仓库里不保存个人资料。

| 后台项目 | 准备内容 |
| --- | --- |
| Package | 从同一份 `release/chrome-版本号/` 取 ZIP 和 `store/`。在该目录运行 `shasum -a 256 -c SHA256SUMS` 核对文件 |
| Store listing | [中英文详情](listing.md)。英文默认，添加简体中文。每种语言按编号上传 5 张 1280 × 800 截图，共用 [图标](assets/icon.png)、[小宣传图](assets/small.png) 和 [横幅](assets/marquee.png) |
| Homepage URL | <https://perchtab.com/> |
| Support URL | <https://perchtab.com/guide/#feedback> |
| Privacy policy URL | <https://perchtab.com/privacy/>。部署后在仓库根目录执行 `curl -fsSL https://perchtab.com/privacy/ \| cmp - src/public/privacy/index.html`，有差异时复核线上正文与候选版 |
| Privacy / Test instructions | [单一用途、权限理由、远程代码、数据申报和测试步骤](review.md)。按[官方隐私字段说明](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy)逐项确认，特别留意可选同步、定位、书签导入、订阅地址和第三方翻译 |
| Distribution | 免费。首轮建议 Private，指定测试者，确认分发地区及是否自动发布。由账号持有人决定 |

## 首次提交

1. 确定账号、发布者身份、联系邮箱、分发地区和适用的交易者声明。开启两步验证，按照[官方注册说明](https://developer.chrome.com/docs/webstore/register)支付一次性费用。确认原来没有同一个商品或已上传的同版本草稿。
2. 先把 `dist-public/` 部署到自己的 HTTPS 域名。用无痕窗口确认根页面、`privacy/`、`guide/`、`guide/#feedback` 和 `app/` 均可公开访问。地址前缀应是实际部署路径。不可使用 localhost。内部预览的 `dist-site/` 包含开发者下载，请与公开站分开。
3. 在[开发者后台](https://chrome.google.com/webstore/devconsole)新增商品，上传发布目录下的 `perch-tab-版本号-chrome.zip`。首次上传会确定商品 ID。不要把整个 release 文件夹再压缩上传。
4. 参考 [listing.md](listing.md) 和 [assets](assets/) 分语言填写商店详情，放置主页、支持及隐私政策 URL。参考 [review.md](review.md) 填单一用途、权限、用户数据、远程代码和审核测试说明，核对声明后由运营方确认。
5. 建议第一轮使用 Private 指定测试者。Unlisted 为持链接可访问，不适合保密测试。提交审核，可取消自动发布。通过后在后台规定的期限内发布。确认安装、重启、不同语言、弱网、拒绝权限、同步、备份恢复和更新后，改为 Public 再提交。详见[发布流程](https://developer.chrome.com/docs/webstore/publish)和[可见性与更新](https://developer.chrome.com/docs/webstore/update)。
6. 公开可安装后，执行 `PERCH_STORE_ID=实际扩展ID npm run build:public`，重新部署 `dist-public/`。开发者模式版用户先按上文备份，在商店版导入并核实，再停用旧版。确认两个版本没有同时接管新标签页。

## 接口成本与发布模式

默认预报使用 MET Norway，本地 GeoNames 城市库提供搜索，历史气温按需查询 Meteostat。公开前按[接口清单](../docs/API-COSTS.md)核对署名和总请求量，验证[天气测试步骤](../docs/WEATHER.md)。未配置商业服务也可以使用默认天气。

## 版本约定

发布前测试版使用 `0.9.x`，计划首次正式发布时使用 `1.0.0`。以根目录 `package.json` 为版本来源。旧的 `2.0.0` 系列仅作本地历史记录，提交时不要误选。首次上传前先确认后台尚未使用更高的数字版本。

## 后续更新

1. 在原商品的 Package 查看已上传的最高数字版本。检查数据迁移、权限变化和隐私政策。根据需要执行 `npm version patch --no-git-tag-version`，小版本或大版本改用 minor 或 major。已上传过同数字版本时必须递增，仅更改 alpha 后缀无效。
2. 更新 `site/public/guide/index.html` 中的变更记录、必要的隐私说明与截图，重新执行上面的发布命令。可在隔离浏览器配置里先用旧版创建数据，再在相同目录替换为新版、重新加载并核对数据。
3. 打开同一商品的 Package → Upload New Package，上传完整新 ZIP，更新变化的后台资料并送审。保持扩展 ID。新增敏感权限可能引发重新授权。商店安装的扩展由 Chrome 检查更新，生效时间取决于浏览器和扩展生命周期。
4. 如果发现严重问题，未发布时取消审核。在已发布版本上可先检查后台是否提供回退选项，或从已知稳定源码构建更高版本重新送审。不要把较低版本号的旧 ZIP 当成更新上传。检查旧版对新数据格式的兼容性。
