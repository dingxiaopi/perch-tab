import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { readCache, readStale, writeCache } from './hooks';

// 同一组件的卡片、详情共享选择，不影响桌面上的其他实例。
const useSelection = create<Record<string, string>>(() => ({}));
export function useFeedChoice<T extends string>(id: string, choices: readonly T[]) {
  const selected = useSelection((s) => s[id]) as T;
  return [
    choices.includes(selected) ? selected : choices[0],
    (value: T) => useSelection.setState({ [id]: value }),
  ] as const;
}

type Status<T> = { key: string; data: T | null; loading: boolean; error: boolean };
const updates = new EventTarget();
const pending = new Set<string>();
const TTL = 600_000;

// 同时打开卡片和详情只发一次请求。切换榜单时不同 key 的响应互不覆盖。
export function useFeed<T>(key: string, request: (signal: AbortSignal) => Promise<T>) {
  const [state, set] = useState<Status<T>>(() => ({
    key,
    data: readStale<T>(key),
    loading: false,
    error: false,
  }));
  function reload() {
    if (pending.has(key)) return;
    const ctrl = new AbortController();
    pending.add(key);
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const publish = (data: T | null, loading: boolean, error: boolean) =>
      updates.dispatchEvent(new CustomEvent(key, { detail: { key, data, loading, error } }));
    const previous = readStale<T>(key);
    publish(previous, true, false);
    request(ctrl.signal)
      .then((data) => {
        writeCache(key, data);
        publish(data, false, false);
      })
      .catch(() => publish(previous, false, true))
      .finally(() => {
        clearTimeout(timer);
        pending.delete(key);
      });
  }
  useEffect(() => {
    const update = (e: Event) => set((e as CustomEvent<Status<T>>).detail);
    updates.addEventListener(key, update);
    const check = () => {
      if (!document.hidden && !readCache(key, TTL)) reload();
    };
    set({ key, data: readStale<T>(key), loading: pending.has(key), error: false });
    check();
    document.addEventListener('visibilitychange', check);
    const interval = setInterval(check, TTL);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', check);
      updates.removeEventListener(key, update);
    };
  }, [key]);
  return { ...(state.key === key ? state : { data: null, loading: true, error: false }), reload };
}
