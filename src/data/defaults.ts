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

function enGroups(): Group[] {
  return [
    {
      id: 'home',
      name: t('defaults.group.home'),
      icon: 'House',
      items: [
        w('weather', '2x2'),
        w('calendar', '2x2'),
        ...sites('YouTube', 'Reddit', 'X', 'Gmail'),
        w('todo', '2x2'),
        ...sites(
          'GitHub',
          'ChatGPT',
          'Claude',
          'Gemini',
          'Netflix',
          'Spotify',
          'Amazon',
          '维基百科',
        ),
        folder(t('defaults.folder.tools'), ['Notion', 'Google Drive', 'Trello', 'DeepL']),
        w('countdown', '2x2'),
        w('quote', '4x2'),
      ],
    },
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
    {
      id: 'home',
      name: t('defaults.group.home'),
      icon: 'House',
      items: [
        w('weather', '2x2'),
        w('calendar', '2x2'),
        ...sites('哔哩哔哩', '知乎', '微博', '小红书'),
        w('todo', '2x2'),
        ...sites(
          'GitHub',
          'ChatGPT',
          'Claude',
          'DeepSeek',
          'YouTube',
          '网易云音乐',
          '豆瓣',
          '淘宝',
          '京东',
        ),
        folder(t('defaults.folder.tools'), ['Notion', '飞书', '语雀', 'DeepL']),
        w('countdown', '2x2'),
        w('quote', '4x2'),
      ],
    },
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
