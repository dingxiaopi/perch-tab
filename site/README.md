# 栖点产品官网

在仓库根目录执行 `npm run build:site`，再执行 `npm run preview:site`，访问 [本地官网](http://localhost:3020/)。修改源码后重新构建即可。需要先按仓库 README 安装依赖。

这个构建目标会重新打包当前工作区的 Chrome 扩展，并在 `dist-site/` 中生成内部官网、`app/` 网页版及下载 ZIP。扩展文件名和官网展示的版本自动读取根目录的 `package.json`。桌面预览使用示例数据截图，更新产品界面后运行 `npm run store:assets` 重拍 `site/images/`。官网插画也用于生成商店宣传图。

原有的 `npm run build:web` 和 GitHub Pages 工作流仍然仅生成新标签页应用。安装指南和隐私说明可用 `/#install`、`/#privacy` 打开。不同源的网页版数据各自保存。

公开发布前核对扩展包内容、隐私政策和联网权限。参阅[项目交接与关键节点](../docs/HANDOFF.md)和[发布手册](../store/README.md)。

## 公开部署

运行 `npm run build:public`，部署整个 `dist-public/`。不提供开发者模式下载。上架前显示准备上架的提示，正式发布后用 `PERCH_STORE_ID=实际的32位扩展ID npm run build:public` 构建带官方商店链接的站点。请在域名根目录或同一子路径下完整部署，使用 HTTPS，开启目录默认首页。隐私政策在 `privacy/`，使用说明、更新和反馈在 `guide/`。发布前检查这些路径能从无登录的浏览器访问。网站和扩展的隐私政策共用 `src/public/privacy/index.html`。

## perchtab.com 自动发布

[CI 工作流](../.github/workflows/ci.yml) 在拉取请求中检查类型、Lint、单元测试、扩展与网页构建，并运行 Chromium 测试。公开构建会检查更新日志、页脚、隐私政策、应用入口资源和安装链接，拒绝 ZIP、源映射和私钥文件。修改版本时同步更新根目录两个 npm 文件和 `site/public/guide/index.html` 最新条目。

合并到原仓库 `main` 后，CI 重新测试。两个检查都通过且提交仍是主分支最新版本时，部署任务取出该次运行的 `dist-public/`，用 Wrangler 上传到已有的 Cloudflare Pages 项目 `perch-tab`。随后比对首页、`/app/`、`/privacy/`、`/guide/` 与构建产物，检查 www 的 301 跳转是否保留路径和查询参数。线上检查失败时可能已经发布，先查部署记录。此流程不提交 Chrome 商店。

- GitHub 仓库的 `production` 环境只允许 `main` 分支。环境机密为 `CLOUDFLARE_ACCOUNT_ID` 和 `CLOUDFLARE_API_TOKEN`，只在上传步骤注入。拉取请求没有部署步骤。合并前重点审查工作流改动。
- Cloudflare 使用仅含 Pages 写入权限的账户令牌。该权限覆盖账户内所有 Pages 项目。到期前创建同权限的新令牌，更新环境机密，在 Actions → CI 选择 `main` 手动运行，验证成功后撤销旧令牌。不要把令牌放进仓库变量、日志或文档。
- 上架前不设置 `PERCH_STORE_ID`。商店公开可安装后，在 GitHub 仓库的 Actions 变量中设置该值并手动运行 CI。
- 构建产物留存一天。需要重新发布时在 Actions 中手动运行最新 `main` 的 CI。紧急回退可在 Cloudflare Pages 中选择此前正常的生产部署回滚，并在仓库撤销问题改动，避免下次发布覆盖回滚结果。
- 自动化不可用时，在干净且通过测试的主分支运行 `npm ci`、`npm run build:public`，通过已登录的 Wrangler 执行 `npx wrangler@4.176.0 pages deploy dist-public --project-name perch-tab --branch main`，再核对四个页面。不要上传 `dist-site/`。
