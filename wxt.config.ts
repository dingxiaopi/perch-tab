import { weatherDefine } from './weather.config.ts';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

// 浏览器插件模式：覆盖新标签页。
export default defineConfig({
  srcDir: 'src',
  publicDir: 'src/public',
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
    define: { ...weatherDefine, 'import.meta.env.PERCH_EXTENSION': 'true' },
  }),
  manifest: {
    // 名称与描述按浏览器语言显示（src/public/_locales）
    name: '__MSG_extName__',
    short_name: 'Perch',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    permissions: ['storage', 'favicon', 'search', 'contextMenus', 'alarms', 'activeTab'],
    optional_permissions: ['bookmarks', 'tabs', 'notifications', 'sessions'],
    // 仅在订阅日历、连接自选数据源时按具体站点申请。
    optional_host_permissions: ['https://*/*'],
    // 公开天气、汇率等接口支持 CORS。中文榜单使用统一的只读数据接口。
    host_permissions: ['https://uapis.cn/*'],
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
  },
});
