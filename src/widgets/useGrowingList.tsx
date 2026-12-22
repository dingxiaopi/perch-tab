import { useCallback, useState, type ReactNode } from 'react';

/**
 * 长列表先画开头一段，滚动到底前再接着画。
 * more 放在滚动容器的最后一项，它的父元素必须就是滚动容器。
 */
export function useGrowingList<T>(items: T[], step = 40): { shown: T[]; more: ReactNode } {
  const [limit, setLimit] = useState(step);
  const sentinel = useCallback(
    (el: HTMLLIElement | null) => {
      if (!el) return;
      const observer = new IntersectionObserver(
        ([entry]) => entry!.isIntersecting && setLimit((n) => n + step),
        { root: el.parentElement, rootMargin: '400px' },
      );
      observer.observe(el);
      return () => observer.disconnect();
    },
    [step],
  );
  return {
    shown: items.length > limit ? items.slice(0, limit) : items,
    // 换 key 重新观察：新增一段后若仍在视野内，会继续接着画
    more:
      items.length > limit ? (
        <li key={'more' + limit} ref={sentinel} aria-hidden className="h-px" />
      ) : null,
  };
}
