import { useCallback, useEffect, useState } from 'react';
import { isExtension } from '@/lib/utils';
import { defineConfig } from '../define';

export interface BookmarksConfig {
  /** 浏览器给出的文件夹编号，只在这台设备上有效，因此不同步 */
  folder?: string;
}

export const bookmarksConfig = defineConfig<BookmarksConfig>({
  kind: 'bookmarks',
  scope: 'instance',
  initial: () => ({}),
  read: (raw) => {
    const folder = (raw as BookmarksConfig | null)?.folder;
    return typeof folder === 'string' && folder ? { folder } : {};
  },
});

export const ROOT = '0';

export interface BookmarkEntry {
  id: string;
  title: string;
  /** 没有网址的是文件夹 */
  url?: string;
}
export interface BookmarkFolder {
  id: string;
  title: string;
  /** 从根到上一级 */
  path: BookmarkEntry[];
  entries: BookmarkEntry[];
}
export type BookmarksState = 'loading' | 'web' | 'ask' | 'failed' | 'missing' | BookmarkFolder;

type Node = Pick<chrome.bookmarks.BookmarkTreeNode, 'id' | 'title' | 'url'>;

/** 只留普通网页和文件夹，书签里的脚本（javascript:）和浏览器内部页面不能从卡片打开 */
export function readEntries(nodes: Node[]): BookmarkEntry[] {
  return nodes.flatMap(({ id, title, url }) => {
    if (url === undefined) return [{ id, title }];
    if (!/^https?:\/\//i.test(url) || !URL.canParse(url)) return [];
    return [{ id, url, title: title.trim() || new URL(url).hostname }];
  });
}

const permissions: chrome.runtime.ManifestPermission[] = ['bookmarks'];
/** 需要在点击事件里调用 */
export const requestBookmarks = () => chrome.permissions.request({ permissions });
export const revokeBookmarks = () => chrome.permissions.remove({ permissions });

async function readFolder(id: string): Promise<BookmarkFolder | 'missing'> {
  const [node] = await chrome.bookmarks.get(id).catch(() => []);
  if (!node || node.url) return 'missing';
  const path: BookmarkEntry[] = [];
  for (let parent = node.parentId; parent !== undefined;) {
    const [up] = await chrome.bookmarks.get(parent);
    if (!up) break;
    path.unshift({ id: up.id, title: up.title });
    parent = up.parentId;
  }
  return {
    id,
    title: node.title,
    path,
    entries: readEntries(await chrome.bookmarks.getChildren(id)),
  };
}

function watch(run: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  // 导入或整理书签时会连续触发，合并成一次
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(run, 120);
  };
  const { onCreated, onRemoved, onChanged, onMoved, onChildrenReordered } = chrome.bookmarks;
  const events = [onCreated, onRemoved, onChanged, onMoved, onChildrenReordered] as {
    addListener: (fn: () => void) => void;
    removeListener: (fn: () => void) => void;
  }[];
  for (const event of events) event.addListener(later);
  return () => {
    clearTimeout(timer);
    for (const event of events) event.removeListener(later);
  };
}

/** 读取一个文件夹并跟随浏览器更新。没有选择文件夹时 folder 为 undefined */
export function useBookmarks(folder: string | undefined, enabled = true) {
  const [state, setState] = useState<BookmarksState>('loading');
  const [granted, setGranted] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    if (!isExtension) return setState('web');
    const check = () =>
      chrome.permissions.contains({ permissions }).then(
        (ok) => {
          setGranted(ok);
          if (!ok) setState('ask');
        },
        () => setState('failed'),
      );
    void check();
    chrome.permissions.onAdded.addListener(check);
    chrome.permissions.onRemoved.addListener(check);
    return () => {
      chrome.permissions.onAdded.removeListener(check);
      chrome.permissions.onRemoved.removeListener(check);
    };
  }, [enabled]);

  const load = useCallback(() => {
    let alive = true;
    readFolder(folder ?? ROOT).then(
      (next) => alive && setState(next),
      () => alive && setState('failed'),
    );
    return () => {
      alive = false;
    };
  }, [folder]);

  useEffect(() => {
    if (!granted) return;
    let cancel = load();
    const reload = () => {
      cancel();
      cancel = load();
    };
    const unwatch = watch(reload);
    return () => {
      cancel();
      unwatch();
    };
  }, [granted, load]);

  return { state, retry: load };
}
