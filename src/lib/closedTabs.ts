/**
 * 最近关闭的标签页（仅插件版）。
 *
 * 浏览器自己保存这份列表（最多 25 项），栖点只在打开面板时读取，不另存、不上传、不同步。
 * 标题和网址需要同时有 sessions 与 tabs 权限。只读本机记录，不调用 getDevices。
 */
import { isExtension } from './utils';

export interface ClosedPage {
  title: string;
  url: string;
}
export interface ClosedEntry {
  id: string;
  /** 关闭时间（毫秒） */
  at: number;
  /** 一项是一个标签页，或一整个窗口 */
  window: boolean;
  pages: ClosedPage[];
}

const permissions: chrome.runtime.ManifestPermission[] = ['sessions', 'tabs'];

export const canReadClosed = async () =>
  isExtension && (await chrome.permissions.contains({ permissions }));
/** 需要在点击事件里调用 */
export const requestClosed = () => chrome.permissions.request({ permissions });
/** 只撤回 sessions：标签页权限还用于项目的收纳和切换 */
export const revokeClosed = () => chrome.permissions.remove({ permissions: ['sessions'] });

/** 新标签页自己不值得恢复：浏览器和栖点的新标签页都略过 */
const isBlank = (url: string, own: string) =>
  url === 'about:blank' || /^(chrome|edge):\/\/(newtab|new-tab-page)\b/.test(url) || url === own;

export function readClosed(sessions: chrome.sessions.Session[], own = ''): ClosedEntry[] {
  return sessions.flatMap((s) => {
    const id = s.tab?.sessionId ?? s.window?.sessionId;
    const pages = (s.tab ? [s.tab] : (s.window?.tabs ?? [])).flatMap(({ title, url }) =>
      url && !isBlank(url.split(/[?#]/)[0]!, own) ? [{ url, title: title?.trim() || url }] : [],
    );
    if (!id || !pages.length) return [];
    return [{ id, at: s.lastModified * 1000, window: !s.tab, pages }];
  });
}

export const listClosed = async () =>
  readClosed(await chrome.sessions.getRecentlyClosed(), chrome.runtime.getURL('newtab.html'));

/** 连同前进后退记录一起恢复，由浏览器放回原来的位置 */
export const restoreClosed = (id: string) => chrome.sessions.restore(id);

export function watchClosed(run: () => void) {
  chrome.sessions.onChanged.addListener(run);
  return () => chrome.sessions?.onChanged.removeListener(run);
}

/** 「5 分钟前」 */
export function closedAgo(at: number, now: number, lang: string): string {
  const minutes = Math.max(0, Math.round((now - at) / 60_000));
  const format = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  if (minutes < 60) return format.format(-minutes, 'minute');
  if (minutes < 24 * 60) return format.format(-Math.round(minutes / 60), 'hour');
  return format.format(-Math.round(minutes / 60 / 24), 'day');
}
