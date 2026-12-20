# 栖点产品官网

在仓库根目录执行 `npm run build:site`，再执行 `npm run preview:site`，访问 [本地官网](http://localhost:3020/)。修改源码后重新构建即可。需要先按仓库 README 安装依赖。

这个构建目标会重新打包当前工作区的 Chrome 扩展，并在 `dist-site/` 中生成内部官网、`app/` 网页版及下载 ZIP。扩展文件名和官网展示的版本自动读取根目录的 `package.json`。桌面预览使用示例数据截图，更新产品界面后可在 `site/images/` 替换。官网插画也用于生成商店宣传图。

原有的 `npm run build:web` 和 GitHub Pages 工作流仍然仅生成新标签页应用。安装指南和隐私说明可用 `/#install`、`/#privacy` 打开。不同源的网页版数据各自保存。

公开发布前核对扩展包内容、隐私政策和联网权限。参阅[项目交接与关键节点](../docs/HANDOFF.md)和[发布手册](../store/README.md)。

## 公开部署

运行 `npm run build:public`，部署整个 `dist-public/`。不提供开发者模式下载。上架前显示准备上架的提示，正式发布后用 `PERCH_STORE_ID=实际的32位扩展ID npm run build:public` 构建带官方商店链接的站点。请在域名根目录或同一子路径下完整部署，使用 HTTPS，开启目录默认首页。隐私政策在 `privacy/`，使用说明、更新和反馈在 `guide/`。发布前检查这些路径能从无登录的浏览器访问。网站和扩展的隐私政策共用 `src/public/privacy/index.html`。
