# 栖点审核填写稿

以下内容对应当前 Chrome 扩展。提交前对照实际版本、开发者身份和控制台提示复核。网页版可选的百度联想和自定义网页引擎未包含在扩展的搜索界面中。

## Single purpose

Perch replaces the Chrome new tab page with a customizable personal desktop. Shortcuts, widgets, local lookup and quick saves help users organize, find and resume content on that desktop. General web searches use the browser’s current provider via chrome.search.query.

## Permission justifications

| 后台字段 | 英文填写稿 |
|---|---|
| storage | Store the local new-tab index, pending saves and reminder schedule. Use browser sync only when the user enables it. |
| favicon | Display locally available site icons for shortcuts on the user’s desktop using Chrome’s favicon endpoint. |
| search | Submit general web queries from the new tab, command palette and unmatched p-keyword searches to the user’s default browser search provider. |
| contextMenus | Offer explicit actions to save the current page, a link or selected text to the new-tab reading list, project or tasks. |
| activeTab | Read the active page title and URL when the user invokes the toolbar action, a save shortcut or a context menu. No scripts are injected. |
| alarms | Wake the service worker at the next scheduled task or focus reminder even if the new tab is closed. |
| bookmarks (optional) | Read bookmarks for the user-initiated import into desktop shortcuts, and to show the folder chosen in the Bookmarks widget. Requested on click; bookmarks are never modified or transmitted. |
| tabs (optional) | On request, read titles and URLs of open tabs to save a workspace, match existing tabs and switch projects. |
| sessions (optional) | With the tabs permission, list tabs and windows recently closed on this device and restore the one the user clicks. Read only while the user has the panel open. Tabs from other devices are never requested. |
| notifications (optional) | Display system notifications for timed tasks and focus sessions when reminders are enabled. |
| https://uapis.cn/* | Fetch public chart data for the trending widget by chart category without cookies or referrer. No browsing data or user searches are sent to this service. |
| https://*/* (optional) | Users can connect an arbitrary HTTPS calendar feed, RSS feed, custom JSON endpoint or DailyHotApi server. The extension requests only the selected host when connecting. It never requests wildcard access at runtime. |

The p omnibox keyword is for explicit local lookup and quick task capture. It does not replace the browser’s search provider.

## Remote code

No. All executable scripts are bundled. The extension retrieves public feeds, calendar data, image and video resources, and user-configured JSON data. Remote data is not executed as JavaScript or WebAssembly. The hosted web app is separate from the extension package.

## 审核测试说明 · Test instructions

No sign-in, payment, credentials or special account is required. Install, open a new tab and accept Chrome’s new tab change if prompted. Skip the welcome tour. Right-click a blank area to add a shortcut or widget. Press / and type GitHub to test local lookup. General web queries use Chrome’s current default engine. Press Tab in the search box to choose a specific site. Save a page via the toolbar action and return to the desktop reading list. The settings panel opens with Alt+Comma. Privacy policy is under About. To test an optional site grant, add the custom data widget and enter a trusted HTTPS JSON URL. Denying access stops the request. Public feeds can vary by region and network. All local desktop features work without a feed.

## 用户数据申报核对

根据[隐私字段指南](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy)及[用户数据 FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)，不能按「无账号」直接勾选不处理数据。请根据后台当日各字段的定义逐项复核以下范围。

- **位置**：城市搜索离线完成。默认预报向 MET Norway 发送城市或定位坐标，打开过去七天时向 Meteostat 发送附近站号和年份。主动定位经授权后在本机降精度。服务端也能看到网络请求 IP。
- **网页历史与网站内容**：处理用户主动选择或导入的标题、URL、书签、选中文字和标签页。浏览器同步可包含桌面快捷方式。用户开启「最近关闭的标签页」后，仅在面板打开时读取本机最近关闭的标题和网址，不保存、不传输。书签组件只读取浏览器书签用于显示，仅保存所选文件夹的编号。没有请求 history 权限。
- **用户活动**：搜索词交给默认搜索服务或所选站点，最近搜索可留在本机。无跨站行为跟踪，不记录网页键盘操作。
- **用户输入、通信及身份信息**：待办、便签、习惯打卡、日历和选中文字可能包含个人内容，部分笔记、任务和打卡记录可在用户开启浏览器同步后传输。根据实际用途核对对应类别。没有栖点账户、广告系统或支付表单。
- **身份验证信息**：私人日历或自定义地址可能带令牌，仅用于请求配置的来源，可能进入用户导出的文件。热榜配置会参与可选同步，不应填写密钥。避免在截图及审核示例中放真实令牌。
- 无专门收集健康、财务或信用数据的功能。汇率是公开市场数据。按后台对各类别的定义确认，切勿把示例当作已经签署的声明。
- 在公开官网放置隐私政策，核对使用目的、有限使用说明、第三方传输和删除方式。确认运营方实际行为符合[有限使用要求](https://developer.chrome.com/docs/webstore/program-policies/limited-use)后再由账号持有人签署。核对官网托管服务访问日志、支持邮箱、内容和素材授权，未来启用收费需重新评估第三方服务条款。
