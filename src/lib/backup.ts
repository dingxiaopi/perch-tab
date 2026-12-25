import { protect, reveal, lockBackup } from '@/lib/privateStorage';
/**
 * 备份 / 恢复 / 清除。
 *
 * 刻意只依赖 localStorage，不依赖任何 store——崩溃页也要能导出数据。
 */
import { BACKUP_KEYS, discardPendingWrites, flushStorage, STORAGE_PREFIX } from '@/store/storage';
import { readProjects } from './projects';
import { sanitizeGroups } from './schema';
import { downloadText } from './utils';
import { t } from '@/i18n';

export const BACKUP_APP = 'Perch';
/** 改名前（LifeTab）导出的备份仍然可以导入 */
const LEGACY_APPS = ['LifeTab'];
export const BACKUP_VERSION = 2;

const pad = (n: number) => String(n).padStart(2, '0');

export function backupFilename(d = new Date()): string {
  return `perch-backup-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}.json`;
}

/** 收集当前全部数据（原样读取，即使数据已损坏也尽量带走） */
export function collectBackup(): Record<string, unknown> {
  flushStorage();
  const payload: Record<string, unknown> = {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
  };
  for (const k of BACKUP_KEYS) {
    const raw = localStorage.getItem(k);
    if (!raw) continue;
    try {
      payload[k] = JSON.parse(reveal(k, raw));
    } catch {
      payload[k] = raw;
    }
  }
  return payload;
}

/** Omit the complete private source records, including names that may echo their URL. */
export function portableBackup(payload: Record<string, unknown>) {
  const copy = structuredClone(payload);
  const data = copy['lifetab:data'] as { state?: Record<string, unknown> } | undefined;
  if (data) {
    const state = data.state;
    if (!state || typeof state !== 'object') throw new BackupError(t('backup.corrupt'));
    state.history = [];
    state.customWidgets = {};
    state.calendars = Array.isArray(state.calendars)
      ? state.calendars.filter((c) => c && typeof c === 'object' && !('url' in c))
      : [];
    const widgets = state.widgetData as Record<string, unknown> | undefined;
    if (widgets) {
      delete widgets.rss;
      delete widgets.snippets;
      delete widgets.offwork;
    }
    const charts = [state.hot, ...Object.values(state.hotByWidget ?? {})];
    for (const chart of charts)
      if (chart && typeof chart === 'object' && 'api' in chart) chart.api = '';
  }
  return copy;
}

export function exportBackup() {
  downloadText(backupFilename(), JSON.stringify(portableBackup(collectBackup()), null, 2));
}

export async function exportPrivate(password: string) {
  const content = await lockBackup(JSON.stringify(collectBackup()), password);
  downloadText(backupFilename().replace('.json', '.encrypted.json'), content);
}

export class BackupError extends Error {}

/**
 * 解析并校验备份文件，返回要写入 localStorage 的键值。
 * 校验不通过时抛出带中文说明的 BackupError，不会写入任何东西。
 */
export function parseBackup(text: string): Array<[string, string]> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError(t('backup.notJson'));
  }
  const app = (data as { app?: unknown } | null)?.app;
  if (
    typeof data !== 'object' ||
    data === null ||
    (app !== BACKUP_APP && !LEGACY_APPS.includes(app as string))
  )
    throw new BackupError(t('backup.notLifetab'));
  const d = data as Record<string, unknown>;
  const out: Array<[string, string]> = [];
  for (const k of BACKUP_KEYS) {
    const v = d[k];
    if (!v || typeof v !== 'object') continue;
    if (k === 'lifetab:projects') {
      const { version, state } = v as { version?: number; state?: { items?: unknown } };
      if (version !== 1 || !Array.isArray(state?.items)) throw new BackupError(t('backup.corrupt'));
      const items = readProjects(state.items);
      if (items.length !== state.items.length) throw new BackupError(t('backup.corrupt'));
      out.push([k, JSON.stringify({ version, state: { items } })]);
      continue;
    }
    if (k === 'lifetab:desktop') {
      const groups = sanitizeGroups((v as { state?: { groups?: unknown } }).state?.groups);
      if (!groups) throw new BackupError(t('backup.corrupt'));
    }
    out.push([k, JSON.stringify(v)]);
  }
  if (!out.length) throw new BackupError(t('backup.empty'));
  return out;
}

/** 把校验过的备份写入 localStorage（调用方随后 rehydrate） */
export function writeBackup(entries: Array<[string, string]>) {
  const changes = entries.map(([key, value]) => ({
    key,
    next: protect(key, value),
    prev: localStorage.getItem(key),
  }));
  // Shrinking records go first. On quota errors, restore the old values in reverse order.
  changes.sort(
    (a, b) => a.next.length - (a.prev?.length ?? 0) - b.next.length + (b.prev?.length ?? 0),
  );
  discardPendingWrites();
  const applied: typeof changes = [];
  try {
    for (const item of changes) {
      localStorage.setItem(item.key, item.next);
      applied.push(item);
    }
  } catch (error) {
    for (const { key, prev } of applied.reverse()) {
      if (prev === null) localStorage.removeItem(key);
      else localStorage.setItem(key, prev);
    }
    throw error;
  }
}

/** 恢复默认布局（崩溃页用，随后刷新页面） */
export function resetLayout() {
  discardPendingWrites();
  localStorage.removeItem('lifetab:desktop');
}

/** 删除本应用的全部本地数据：localStorage、IndexedDB（上传的壁纸） */
export async function clearAllData() {
  discardPendingWrites();
  // 收件箱、地址栏索引和提醒也属于本机数据，保留用户的远端同步副本。
  if (typeof chrome !== 'undefined' && chrome.runtime?.id && chrome.storage?.local) {
    await chrome.storage.local.clear();
    await chrome.alarms.clear('perch:reminder');
  }
  for (const k of Object.keys(localStorage))
    if (k.startsWith(STORAGE_PREFIX)) localStorage.removeItem(k);
  await new Promise<void>((resolve) => {
    try {
      const req = indexedDB.deleteDatabase('lifetab');
      req.onsuccess = req.onerror = req.onblocked = () => resolve();
    } catch {
      resolve();
    }
  });
}
