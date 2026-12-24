import { protect, reveal } from '@/lib/privateStorage';
/**
 * 持久化存储：localStorage + 延迟合并写入 + 写入失败提示。
 *
 * 1. 延迟写入：zustand persist 默认每次 set 都同步 JSON.stringify 整个 store 并写 localStorage。
 *    拖拽时每交换一次位置就是一次全量序列化（含图片图标的 dataURL），
 *    还会让其它新标签页收到 storage 事件、各自重新解析整份数据。
 *    这里把 200ms 内的写入合并成一次，页面隐藏 / 关闭时立即落盘。
 * 2. 写入失败：localStorage 通常只有 5MB，写满后默认被静默吞掉——用户以为保存了，刷新后全丢。
 *    这里捕获失败并提示，且 10 秒内只提示一次。
 */
import type { PersistStorage, StorageValue } from 'zustand/middleware';
import { useUI } from './ui';
import { t } from '@/i18n';

const WRITE_DELAY = 200;

const pending = new Map<string, unknown>();
let timer: ReturnType<typeof setTimeout> | undefined;
let lastWarn = 0;

function warn(e: unknown) {
  const now = Date.now();
  if (now - lastWarn < 10_000) return;
  lastWarn = now;
  const quota = e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22);
  // 存储失败可能发生在 set() 内部，推迟到下一轮再更新 UI，避免嵌套更新
  setTimeout(() => useUI.getState().toast(t(quota ? 'storage.full' : 'storage.failed')));
  console.error('[Perch] 持久化失败', e);
}

/** 立即把待写入的数据落盘，返回是否全部成功 */
export function flushStorage(): boolean {
  let ok = true;
  clearTimeout(timer);
  timer = undefined;
  for (const [name, value] of pending) {
    try {
      localStorage.setItem(name, protect(name, JSON.stringify(value)));
    } catch (e) {
      ok = false;
      warn(e);
    }
  }
  pending.clear();
  return ok;
}

/**
 * 丢弃尚未落盘的写入。直接改写 localStorage（导入备份、清除数据、恢复默认）之前必须调用，
 * 否则旧状态会在稍后（或页面关闭时）落盘，把新数据覆盖回去。
 */
export function discardPendingWrites() {
  clearTimeout(timer);
  timer = undefined;
  pending.clear();
}

/** 丢弃某个键的待写入（其它标签页已写入更新的数据时，以对方为准，保证各页一致） */
export function dropPendingWrite(name: string) {
  pending.delete(name);
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushStorage);
  window.addEventListener('beforeunload', flushStorage);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushStorage();
  });
}

/** 本机有内容、但这次打开时读不出来的键 */
const unreadable = new Set<string>();
export const isUnreadable = (name: string) => unreadable.has(name);

export function persistStorage<S>(): PersistStorage<S> {
  return {
    getItem: (name) => {
      // 还没落盘的数据才是最新的
      if (pending.has(name)) return pending.get(name) as StorageValue<S>;
      let raw: string | null;
      try {
        raw = localStorage.getItem(name);
      } catch {
        return null;
      }
      if (!raw) return null;
      // 读不出来时要抛出去：当成「没有数据」会不声不响地换成默认内容，再被下一次保存盖掉
      try {
        const value = JSON.parse(reveal(name, raw)) as StorageValue<S>;
        unreadable.delete(name);
        return value;
      } catch (e) {
        unreadable.add(name);
        throw e;
      }
    },
    setItem: (name, value) => {
      pending.set(name, value);
      timer ??= setTimeout(flushStorage, WRITE_DELAY);
    },
    removeItem: (name) => {
      pending.delete(name);
      try {
        localStorage.removeItem(name);
      } catch {
        /* noop */
      }
    },
  };
}

/**
 * 读入失败时报告。zustand 默认会静默吞掉读入错误，结果是用户数据「看起来全丢了」，
 * 而且毫无线索——这里至少留下日志并提示用户。
 */
export function reportHydration<S>(name: string) {
  return (_initial: S) => (_state?: S, error?: unknown) => {
    if (!error) return;
    console.error(`[Perch] 读取 ${name} 失败`, error);
    setTimeout(() =>
      useUI.getState().toast(
        t('storage.loadFailed'),
        {
          label: t('storage.openBackups'),
          run: () =>
            useUI.getState().openModal({ type: 'settings', tab: 'data', section: 'backups' }),
        },
        20_000,
      ),
    );
  };
}

/** 应用写入 localStorage 的全部键前缀 */
export const STORAGE_PREFIX = 'lifetab:';

/** 参与备份 / 恢复的 store */
export const BACKUP_KEYS = [
  'lifetab:desktop',
  'lifetab:settings',
  'lifetab:data',
  'lifetab:projects',
] as const;
