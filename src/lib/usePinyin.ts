import { useEffect, useSyncExternalStore } from 'react';
import { ensurePinyin, isPinyinLoaded, subscribePinyin } from './pinyin';

/** 触发加载拼音字表，并在就绪后重新渲染 */
export function usePinyinReady(needed = true): boolean {
  useEffect(() => {
    if (needed) void ensurePinyin();
  }, [needed]);
  return useSyncExternalStore(subscribePinyin, isPinyinLoaded, isPinyinLoaded);
}
