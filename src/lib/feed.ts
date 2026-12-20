import { useEffect, useState } from 'react';
import { useData } from '@/store/data';
import { readCache, readStale, writeCache } from './hooks';

// 同一组件的卡片、详情共享选择，不影响桌面上的其他实例。
export function useFeedChoice<T extends string>(id: string, choices: readonly T[]) {
  const selected = useData((s) => s.feedChoices[id]) as T;
  return [
    choices.includes(selected) ? selected : choices[0],
    (value: T) => useData.setState((s) => ({ feedChoices: { ...s.feedChoices, [id]: value } })),
  ] as const;
}

type Status<T> = { key: string; data: T | null; loading: boolean; error: boolean };
const updates = new EventTarget();
const pending = new Set<string>();
const TTL = 600_000;

// 同时打开卡片和详情只发一次请求。切换榜单时不同 key 的响应互不覆盖。
export function useFeed<T>(key: string, request: (signal: AbortSignal) => Promise<T>, ttl = TTL) {
  const [state, set] = useState<Status<T>>(() => ({
    key,
    data: readStale<T>(key),
    loading: false,
    error: false,
  }));
  function load(manual: boolean) {
    if (pending.has(key)) return;
    pending.add(key);
    const publish = (data: T | null, loading: boolean, error: boolean) =>
      updates.dispatchEvent(new CustomEvent(key, { detail: { key, data, loading, error } }));
    const failureKey = key + ':failed';
    const run = async () => {
      // 拿到锁时，其他标签页可能已刷新成功或遇到限流。
      if (!manual) {
        const cached = readCache<T>(key, ttl);
        if (cached !== null) return publish(cached, false, false);
        if (readCache(failureKey, 90_000)) return publish(readStale<T>(key), false, true);
      }
      const previous = readStale<T>(key);
      publish(previous, true, false);
      try {
        const data = await request(AbortSignal.timeout(8000));
        writeCache(key, data);
        if (readStale(failureKey)) writeCache(failureKey, false);
        publish(data, false, false);
      } catch {
        writeCache(failureKey, true);
        publish(previous, false, true);
      }
    };
    const task = navigator.locks ? navigator.locks.request(key, run) : run();
    void task
      .catch(() => publish(readStale<T>(key), false, true))
      .finally(() => pending.delete(key));
  }
  const reload = () => load(true);
  useEffect(() => {
    const update = (e: Event) => set((e as CustomEvent<Status<T>>).detail);
    updates.addEventListener(key, update);
    const check = () => {
      if (document.hidden) return;
      const fresh = readCache<T>(key, ttl);
      if (fresh === null) load(false);
      else if (!pending.has(key)) set({ key, data: fresh, loading: false, error: false });
    };
    set({ key, data: readStale<T>(key), loading: pending.has(key), error: false });
    check();
    document.addEventListener('visibilitychange', check);
    const interval = setInterval(check, ttl);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', check);
      updates.removeEventListener(key, update);
    };
  }, [key, ttl]);
  // 缓存标识只在 hook 内使用，透传给 React 会让整张卡片重新挂载并丢失焦点。
  if (state.key !== key) return { data: null, loading: true, error: false, reload };
  const { data, loading, error } = state;
  return { data, loading, error, reload };
}
