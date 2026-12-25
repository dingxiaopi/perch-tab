import { protect, reveal } from '@/lib/privateStorage';
/**
 * 自动快照：每天第一次打开时，把当时的数据存一份到 IndexedDB，保留最近 7 份；
 * 导入、恢复、重置之前另存一份，保留最近 3 份。
 *
 * 和 backup.ts 一样不依赖任何 store，崩溃页也能用来恢复。
 */
import { BACKUP_KEYS, isUnreadable } from '@/store/storage';
import { collectBackup } from './backup';
import { ymd } from './date';
import { idbDelete, idbGet, idbKeys, idbSet } from './idb';

export type SnapshotKind = 'auto' | 'change';
export interface Snapshot {
  key: string;
  at: number;
  kind: SnapshotKind;
}

const PREFIX = 'snapshot:';
const KEEP: Record<SnapshotKind, number> = { auto: 7, change: 3 };

function parseKey(key: string): Snapshot | null {
  const m = /^snapshot:(\d+):(auto|change)$/.exec(key);
  return m ? { key, at: Number(m[1]), kind: m[2] as SnapshotKind } : null;
}

/** 最新的在前 */
export async function listSnapshots(): Promise<Snapshot[]> {
  return (await idbKeys())
    .map(parseKey)
    .filter((x): x is Snapshot => x !== null)
    .sort((a, b) => b.at - a.at);
}

/** 超出保留份数的旧快照 */
export function expired(list: Snapshot[]): Snapshot[] {
  return (['auto', 'change'] as const).flatMap((kind) =>
    list
      .filter((x) => x.kind === kind)
      .sort((a, b) => b.at - a.at)
      .slice(KEEP[kind]),
  );
}

async function save(kind: SnapshotKind, now: number) {
  // 还没有保存过桌面（首次使用，或刚清空数据）时没有可备份的内容
  if (!localStorage.getItem('lifetab:desktop')) return;
  const key = `${PREFIX}${now}:${kind}`;
  const blob = new Blob([protect(key, JSON.stringify(collectBackup()))], {
    type: 'application/json',
  });
  await idbSet(key, blob);
  for (const old of expired(await listSnapshots())) await idbDelete(old.key);
}

/** 当天还没有快照时存一份 */
export async function dailySnapshot(now = Date.now()) {
  // 有内容读不出来时不存：最新的一份备份应该是好的
  if (BACKUP_KEYS.some(isUnreadable)) return;
  const run = async () => {
    const today = ymd(new Date(now));
    const list = await listSnapshots();
    if (list.some((x) => x.kind === 'auto' && ymd(new Date(x.at)) === today)) return;
    await save('auto', now);
  };
  try {
    // 浏览器恢复会话时会同时打开多个新标签页
    if (navigator.locks) await navigator.locks.request('perch:snapshot', run);
    else await run();
  } catch (e) {
    console.error('[Perch] 自动备份失败', e);
  }
}

/** 覆盖数据之前调用。存不下时不阻止用户继续，由调用方决定是否提示 */
export async function snapshotBeforeChange(): Promise<boolean> {
  try {
    await save('change', Date.now());
    return true;
  } catch (e) {
    console.error('[Perch] 备份失败', e);
    return false;
  }
}

export async function readSnapshot(key: string): Promise<string | null> {
  const raw = await (await idbGet(key))?.text();
  return raw ? reveal(key, raw) : null;
}
