import { defineConfig } from '../define';
import { t } from './messages';

export interface Decide {
  title: string;
  items: string[];
  /** 上次选中的，刷新后仍显示 */
  last?: string;
}

export const MAX_ITEMS = 60;
export const MAX_TITLE = 30;
const MAX_TEXT = 40;
export const PRESETS = ['meal', 'drink', 'weekend', 'yesno'] as const;

/** 每行一个，去掉空行和重复 */
export const splitItems = (text: string) =>
  [...new Set(text.split('\n').map((x) => x.trim().slice(0, MAX_TEXT)))]
    .filter(Boolean)
    .slice(0, MAX_ITEMS);

export const preset = (key: (typeof PRESETS)[number]): Decide => ({
  title: t(key),
  items: splitItems(t(`${key}Items`)),
});

export const decideConfig = defineConfig<Decide>({
  kind: 'decide',
  scope: 'instance',
  initial: () => preset('meal'),
  read: (raw) => {
    const x = raw as Partial<Decide> | null;
    if (!Array.isArray(x?.items)) return null;
    const items = splitItems(x.items.filter((v) => typeof v === 'string').join('\n'));
    return {
      title: typeof x.title === 'string' ? x.title.slice(0, MAX_TITLE) : '',
      items,
      ...(typeof x.last === 'string' && items.includes(x.last) && { last: x.last }),
    };
  },
});

/** 随机选一个。有得选时不会连着两次一样 */
export function choose({ items, last }: Decide, random = Math.random): string | undefined {
  const rest = items.length > 1 ? items.filter((x) => x !== last) : items;
  return rest[Math.floor(random() * rest.length)];
}
