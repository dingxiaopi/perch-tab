import { onlineWeather } from '@/lib/weatherApi';
import { BROWSER_PAGES, SITE_LIBRARY, siteName } from '@/data/sites';
import { getLang, t } from '@/i18n';
import type {
  DesktopItem,
  FolderItem,
  Group,
  SiteItem,
  WidgetItem,
  WidgetKind,
  TileSize,
} from '@/store/types';

let n = 0;
const id = (p: string) => `${p}${(++n).toString(36)}`;

export function siteFromLibrary(name: string): SiteItem {
  const s = SITE_LIBRARY.find((x) => x.name === name);
  if (!s) throw new Error(`unknown library site ${name}`);
  return { id: id('s'), type: 'site', name: siteName(s), url: s.url, icon: { mode: 'auto' } };
}

const w = (kind: WidgetKind, size: TileSize): WidgetItem => ({
  id: id('w'),
  type: 'widget',
  kind,
  size,
});
const folder = (name: string, names: string[], size: '1x1' | '2x2' = '1x1'): FolderItem => ({
  id: id('f'),
  type: 'folder',
  name,
  size,
  children: names.map(siteFromLibrary),
});
const sites = (...names: string[]): DesktopItem[] => names.map(siteFromLibrary);

/** 默认布局：按语言给出两套（英文用户不需要微博、小红书） */
export function defaultGroups(): Group[] {
  n = 0;
  return getLang() === 'zh' ? zhGroups() : enGroups();
}

// 网址导航和默认布局共用分区，旧桌面可按需补齐缺少的入口。
export function homeShortcuts(lang = getLang()) {
  const zh = lang === 'zh';
  return {
    social: zh ? ['哔哩哔哩', '抖音', '小红书', '知乎'] : ['YouTube', 'Reddit', 'X', 'Gmail'],
    work: ['GitHub', 'Claude', 'ChatGPT', zh ? 'DeepSeek' : 'Gemini'],
    daily: zh ? ['淘宝', '京东'] : ['Spotify', 'Amazon'],
    media: zh ? ['网易云音乐'] : ['Netflix'],
    more: zh
      ? ['豆包', '通义', 'WorkBuddy', 'Kimi', '微博', 'YouTube', '微信读书']
      : ['DeepSeek', 'Perplexity', 'Canva', 'Dribbble', 'Steam', 'Pinterest', '维基百科'],
    browser: BROWSER_PAGES.map((site) => site.name),
  };
}

/** 默认 12 列。信息卡片占上两行，一言下接在左侧，右侧为两排网站。
 * 保持普通自动布局，让用户可以直接拖动，窄窗口也能自动换行。
 */
function homeGroup(lang: 'zh' | 'en'): Group {
  const zh = lang === 'zh';
  const shortcuts = homeShortcuts(lang);
  return {
    id: 'home',
    name: t('defaults.group.home'),
    icon: 'House',
    items: [
      w(onlineWeather ? 'weather' : 'pomodoro', '2x2'),
      w('calendar', '2x2'),
      w('hot', '4x2'),
      w('offwork', '2x2'),
      // 这张节假日卡使用中国大陆的调休安排。
      w(zh ? 'holiday' : 'todo', '2x2'),
      w('quote', '4x2'),
      ...sites(
        ...(zh
          ? ['DeepSeek', 'Claude', 'ChatGPT', 'WorkBuddy', 'Kimi', 'GitHub', '哔哩哔哩', '抖音']
          : [...shortcuts.social, ...shortcuts.work]),
      ),
      ...sites(
        ...(zh
          ? ['小红书', '知乎', '淘宝', '京东', '网易云音乐']
          : [...shortcuts.daily, ...shortcuts.media]),
      ),
      folder(
        t('defaults.folder.tools'),
        zh
          ? ['Notion', '飞书', '腾讯文档', '百度网盘', 'QQ 邮箱', 'DeepL']
          : ['Notion', 'Google Drive', 'Trello', 'DeepL', 'Figma'],
      ),
      ...sites(
        ...(zh ? ['豆包', '通义', '微博', 'YouTube', '微信读书'] : shortcuts.more),
        ...shortcuts.browser,
      ),
      // 「添加」跟在浏览器入口后面，其余列留空。
    ],
  };
}

function enGroups(): Group[] {
  return [
    homeGroup('en'),
    {
      id: 'work',
      name: t('defaults.group.work'),
      icon: 'Briefcase',
      items: [
        w('pomodoro', '2x2'),
        w('notes', '2x2'),
        ...sites(
          'GitHub',
          'Stack Overflow',
          'MDN',
          'Figma',
          'Notion',
          'Gmail',
          'Vercel',
          'Hacker News',
        ),
        folder(
          t('defaults.folder.ai'),
          ['ChatGPT', 'Claude', 'Gemini', 'Perplexity', 'DeepSeek', 'Midjourney', 'Hugging Face'],
          '2x2',
        ),
        w('progress', '2x2'),
      ],
    },
    {
      id: 'fun',
      name: t('defaults.group.fun'),
      icon: 'Gamepad2',
      items: [
        ...sites('YouTube', 'Netflix', 'Spotify', 'Apple Music', 'Steam', 'Reddit'),
        w('clock', '2x2'),
        ...sites('The Verge', 'Pinterest'),
      ],
    },
    {
      id: 'design',
      name: t('defaults.group.design'),
      icon: 'Palette',
      items: sites('Figma', 'Dribbble', 'Behance', 'Unsplash', 'Pinterest', 'Canva'),
    },
  ];
}

function zhGroups(): Group[] {
  return [
    homeGroup('zh'),
    {
      id: 'work',
      name: t('defaults.group.work'),
      icon: 'Briefcase',
      items: [
        w('pomodoro', '2x2'),
        w('notes', '2x2'),
        ...sites('GitHub', '掘金', 'Stack Overflow', 'MDN', 'Figma', 'Notion', 'Gmail', 'Vercel'),
        folder(
          t('defaults.folder.ai'),
          ['ChatGPT', 'Claude', 'Gemini', 'DeepSeek', 'Kimi', 'Perplexity', '豆包', '通义'],
          '2x2',
        ),
        w('progress', '2x2'),
      ],
    },
    {
      id: 'fun',
      name: t('defaults.group.fun'),
      icon: 'Gamepad2',
      items: [
        ...sites(
          '哔哩哔哩',
          'YouTube',
          'Netflix',
          '爱奇艺',
          '腾讯视频',
          '抖音',
          '网易云音乐',
          'QQ 音乐',
          'Spotify',
          'Steam',
        ),
        w('clock', '2x2'),
        ...sites('豆瓣', '微信读书', '虎扑', '少数派'),
      ],
    },
    {
      id: 'design',
      name: t('defaults.group.design'),
      icon: 'Palette',
      items: sites(
        'Figma',
        'Dribbble',
        'Behance',
        '站酷',
        'Unsplash',
        'Pinterest',
        'Canva',
        'iconfont',
      ),
    },
  ];
}
