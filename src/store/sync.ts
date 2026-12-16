/**
 * 多标签页同步：用户通常同时开着多个新标签页，
 * 任一页面修改后，其它页面通过 storage 事件重新读取持久化数据。
 */
import { dropPendingWrite } from './storage';

interface Persistable {
  persist: { rehydrate: () => Promise<void> | void };
}

export function syncAcrossTabs(store: Persistable, key: string) {
  if (typeof window === 'undefined') return;
  window.addEventListener('storage', (e) => {
    if (e.key !== key || !e.newValue) return;
    // 本页若有尚未落盘的旧写入，以对方的新数据为准，否则稍后会把对方的修改覆盖回去
    dropPendingWrite(key);
    void store.persist.rehydrate();
  });
}
