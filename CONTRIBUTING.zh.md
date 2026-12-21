# 参与贡献

[English](CONTRIBUTING.md)

## 准备环境

使用 Node.js 24 和 npm。运行 `npm ci`，再运行 `npm run dev`。

## 添加组件

运行 `npm run widget:new <kind>` 生成一个能直接运行的组件，再按[组件规范](docs/WIDGETS.md)修改。纯本地组件可以直接提交 PR。需要联网的组件请先提交[组件提案](https://github.com/dingxiaopi/perch-tab/issues/new?template=widget_proposal.yml)。

## 修改代码

- 每个 PR 只做一件事，并说明用户能看到的变化。
- 涉及日期、存储和交互时，增加或更新测试。
- 提交前运行 `npm run typecheck`、`npm run lint`、`npm test`、`npm run build` 和 `npm run test:e2e`。首次运行浏览器测试前，先运行 `npx playwright install chromium`。
- 提交信息使用 Conventional Commits 格式，例如 `feat: add local countdowns`。

## 提交 PR

写明要解决的问题、做法、测试情况，以及隐私或权限方面的变化。界面改动请附截图。
