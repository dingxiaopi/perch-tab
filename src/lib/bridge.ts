/**
 * 新标签页与后台脚本之间的约定。
 *
 * 用户数据都在页面的 localStorage 里，后台脚本读不到，所以通过 chrome.storage.local 传递：
 * - 收件箱（后台 → 页面）：右键菜单、快捷键、地址栏里保存的内容先放这里，页面打开后并入。
 * - 镜像（页面 → 后台）：地址栏搜索要用的标题和网址、当前项目名、界面语言。只存在本机。
 */
import type { Lang } from '@/i18n';

export const INBOX_KEY = 'perch:inbox';
export const MIRROR_KEY = 'perch:mirror';
/** 收件箱的读改写都要先拿到这把锁；后台和页面同源，共用同一把 */
export const INBOX_LOCK = 'perch:inbox';
const INBOX_MAX = 500;

export interface InboxEntry {
  id: string;
  at: number;
  kind: 'reading' | 'todo' | 'project';
  url?: string;
  title?: string;
  text?: string;
  /** 用户自己输入的待办要识别日期；从网页上选中的文字保持原样 */
  parse?: boolean;
  projectId?: string;
}

export interface MirrorItem {
  title: string;
  url: string;
}

export interface Mirror {
  lang: Lang;
  /** 搜索引擎地址模板 */
  engine: string;
  project?: { id: string; name: string };
  items: MirrorItem[];
}

export function readInbox(value: unknown): InboxEntry[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (e): e is InboxEntry =>
      !!e &&
      typeof e.id === 'string' &&
      Number.isFinite(e.at) &&
      (e.kind === 'todo' ? typeof e.text === 'string' : typeof e.url === 'string'),
  );
}

async function updateInbox(fn: (list: InboxEntry[]) => InboxEntry[]) {
  await navigator.locks.request(INBOX_LOCK, async () => {
    const list = readInbox((await chrome.storage.local.get(INBOX_KEY))[INBOX_KEY]);
    await chrome.storage.local.set({ [INBOX_KEY]: fn(list) });
  });
}

export const pushInbox = (entry: InboxEntry) =>
  updateInbox((list) => [...list, entry].slice(-INBOX_MAX));
