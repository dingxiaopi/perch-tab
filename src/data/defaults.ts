import { onlineWeather } from '@/lib/weatherApi';
import { SITE_LIBRARY, siteName } from '@/data/sites';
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

/** 默认 12 列分成三个四列区。左右放整幅卡片，中间留给常用入口和待办。
 * 保持普通自动布局，让用户可以直接拖动，窄窗口也能自动换行。
 */
function homeGroup(lang: 'zh' | 'en'): Group {
  const zh = lang === 'zh';
  return {
    id: 'home',
    name: t('defaults.group.home'),
    icon: 'House',
    items: [
      w(onlineWeather ? 'weather' : 'pomodoro', '2x2'),
      w('calendar', '2x2'),
      ...(zh
        ? sites('哔哩哔哩', '知乎', '小红书', 'YouTube')
        : sites('YouTube', 'Reddit', 'X', 'Gmail')),
      w('hot', '4x2'),
      ...(zh
        ? sites('GitHub', 'Claude', 'ChatGPT', 'DeepSeek')
        : sites('GitHub', 'Claude', 'ChatGPT', 'Gemini')),
      w('quote', '4x2'),
      w('todo', '2x2'),
      ...(zh ? sites('网易云音乐', '淘宝') : sites('Spotify', 'Amazon')),
      w('trending', '4x2'),
      folder(
        t('defaults.folder.tools'),
        zh
          ? ['Notion', '飞书', '腾讯文档', '百度网盘', 'QQ 邮箱', 'DeepL']
          : ['Notion', 'Google Drive', 'Trello', 'DeepL', 'Figma'],
      ),
      // 第 12 个快捷入口由 Grid 的「添加」按钮补齐。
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
