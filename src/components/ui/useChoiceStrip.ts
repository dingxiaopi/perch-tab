import { useLayoutEffect, useRef } from 'react';

function center(row: HTMLDivElement, animate: boolean) {
  const active = row.querySelector<HTMLElement>('[aria-pressed=true]');
  if (!active) return;
  row.scrollTo({
    left: active.offsetLeft + (active.offsetWidth - row.clientWidth) / 2,
    behavior:
      animate && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant',
  });
}

/** 在容器内移动选中项，避免 scrollIntoView 带动整个桌面或弹窗。 */
export function useChoiceStrip(order: string, current: string) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const row = ref.current;
    if (!row) return;
    const fade = () => {
      const left = row.scrollLeft > 1 ? 'transparent, black 15px' : 'black';
      const right =
        row.scrollWidth - row.clientWidth - row.scrollLeft > 1
          ? 'black calc(100% - 15px), transparent'
          : 'black';
      row.style.maskImage = 'linear-gradient(to right, ' + left + ', ' + right + ')';
    };
    const resize = () => {
      center(row, false);
      fade();
    };
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || row.scrollWidth <= row.clientWidth) return;
      e.stopPropagation();
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      row.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(row);
    resize();
    row.addEventListener('scroll', fade);
    row.addEventListener('wheel', wheel, { passive: false });
    return () => {
      observer.disconnect();
      row.removeEventListener('scroll', fade);
      row.removeEventListener('wheel', wheel);
    };
  }, [order]);
  useLayoutEffect(() => {
    if (ref.current) center(ref.current, true);
  }, [current]);

  return { ref, recenter: () => center(ref.current!, true) };
}
