import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

// 浏览器插件模式：覆盖新标签页。
export default defineConfig({
  srcDir: 'src',
  publicDir: 'src/public',
  modules: ['@wxt-dev/module-react'],
  vite: () => ({ plugins: [tailwindcss()] }),
  manifest: {
    // 名称与描述按浏览器语言显示（src/public/_locales）
    name: '__MSG_extName__',
    short_name: 'Perch',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    // declarativeNetRequestWithHostAccess：只为热搜榜补微博接口要求的 Referer（规则见 public/rules.json）
    // contextMenus / alarms：右键保存、到点提醒。activeTab：只在用户点图标、右键菜单或按快捷键时，
    // 临时读取当前网页的标题和网址。这三项安装时都不会出现权限警告。
    permissions: [
      'storage',
      'favicon',
      'declarativeNetRequestWithHostAccess',
      'contextMenus',
      'alarms',
      'activeTab',
    ],
    // 用到时才申请：导入书签、收纳标签页、到点提醒
    optional_permissions: ['bookmarks', 'tabs', 'notifications'],
    // 订阅日历时，只为用户填写的那个网站申请访问权限
    optional_host_permissions: ['https://*/*'],
    host_permissions: [
      'https://api.open-meteo.com/*',
      'https://geocoding-api.open-meteo.com/*',
      'https://air-quality-api.open-meteo.com/*',
      'https://api.frankfurter.dev/*',
      // 热搜榜（不经过中间服务器，直连各站公开接口）
      'https://weibo.com/*',
      'https://api.zhihu.com/*',
      'https://top.baidu.com/*',
      'https://www.toutiao.com/*',
      'https://cache.thepaper.cn/*',
      'https://api.juejin.cn/*',
      'https://sspai.com/*',
      'https://hn.algolia.com/*',
      'https://api.github.com/*',
      // 编辑图标时从 App Store 搜索（仅用户主动搜索时）
      'https://itunes.apple.com/*',
      'https://*.mzstatic.com/*',
      'https://api.bing.com/*',
      'https://www.bing.com/*',
      'https://suggestion.baidu.com/*',
      'https://v1.hitokoto.cn/*',
    ],
    // 地址栏输入 p + 空格，搜索栖点里的网站、稍后读和项目
    omnibox: { keyword: 'p' },
    commands: {
      _execute_action: { suggested_key: { default: 'Alt+Shift+P' } },
      'save-page': {
        suggested_key: { default: 'Alt+Shift+S' },
        description: '__MSG_cmdSavePage__',
      },
    },
    chrome_url_overrides: { newtab: 'newtab.html' },
    declarative_net_request: {
      rule_resources: [{ id: 'hot', enabled: true, path: 'rules.json' }],
    },
  },
});
