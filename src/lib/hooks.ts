import { protect, reveal } from '@/lib/privateStorage';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { ensureLunar, isLunarLoaded, subscribeLunar } from './date';

/** 当前时间，按 intervalMs 对齐刷新（整秒/整分），避免「跳秒」 */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(new Date());
      t = setTimeout(tick, intervalMs - (Date.now() % intervalMs) + 5);
    };
    t = setTimeout(tick, intervalMs - (Date.now() % intervalMs) + 5);
    return () => clearTimeout(t);
  }, [intervalMs]);
  return now;
}

/** 带过期时间的 localStorage 缓存 */
export function readCache<T>(key: string, maxAgeMs: number): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const { at, data } = JSON.parse(reveal(key, raw)) as { at: number; data: T };
    return Date.now() - at < maxAgeMs ? data : null;
  } catch {
    return null;
  }
}

export function readStale<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(reveal(key, raw)) as { data: T }).data : null;
  } catch {
    return null;
  }
}

export function writeCache<T>(key: string, data: T) {
  try {
    localStorage.setItem(key, protect(key, JSON.stringify({ at: Date.now(), data })));
  } catch {
    /* noop */
  }
}

/** 需要时加载农历库；返回是否已加载，加载完成时触发重新渲染 */
export function useLunarReady(needed = true): boolean {
  useEffect(() => {
    if (needed) void ensureLunar();
  }, [needed]);
  return useSyncExternalStore(subscribeLunar, isLunarLoaded, isLunarLoaded);
}
