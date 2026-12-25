import { flushSync } from 'react-dom';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { freeGridTarget } from '@/components/shell/drag';
import { arrange, currentCells, isFree } from '@/lib/freeGrid';
import { useSettings } from '@/store/settings';
import { activeGroup, useDesktop } from '@/store/desktop';
import type { Group, WidgetItem } from '@/store/types';
import { useUI, type WidgetDrop } from '@/store/ui';

function placement(
  area: HTMLElement,
  group: Group,
  item: WidgetItem,
  x: number,
  y: number,
): WidgetDrop | undefined {
  const grid = area.querySelector<HTMLElement>('[data-drop-container]');
  if (!grid) return;
  const previous = useUI.getState().widgetDrop;
  const { items, id: groupId } = group;
  if (isFree(group)) {
    const target = freeGridTarget(grid, item.size, x, y);
    if (!target) return;
    const { columns, col, row } = target;
    const cell = previous?.positions?.[item.id];
    if (cell?.col === col && cell.row === row) return previous;
    const { maxCols, showAddTile } = useSettings.getState();
    const base = currentCells(group, columns, maxCols, showAddTile);
    const positions = arrange([...items, item], columns, base, {
      id: item.id,
      cell: { col, row },
    });
    return { groupId, item, index: items.length, positions, compact: columns < maxCols };
  }

  const hit = document.elementFromPoint(x, y);
  if (previous && hit?.closest('[data-widget-placeholder]')) return previous;
  const tile = hit?.closest<HTMLElement>('[data-tile-id]');
  let index = items.length;
  if (tile && grid.contains(tile)) {
    const box = tile.getBoundingClientRect();
    index =
      items.findIndex((i) => i.id === tile.dataset.tileId) + Number(x > box.left + box.width / 2);
  } else if (previous && hit === grid) {
    // 在图标间隙穿过时保留落点，避免来回跳到末尾。
    return previous;
  }
  return previous?.index === index ? previous : { groupId, item, index };
}

/** 直到松手才写入，取消时保留面板的搜索、尺寸和滚动位置。 */
export function beginWidgetDrag(
  e: ReactPointerEvent<HTMLButtonElement>,
  group: Group,
  item: WidgetItem,
  onPlace: (drop: WidgetDrop) => void,
) {
  if (!e.isPrimary || e.button !== 0) return;
  const source: HTMLButtonElement = e.currentTarget;
  const overlay = source.closest('[role=dialog]')?.parentElement;
  const sample = source.closest('article')?.querySelector<HTMLElement>('.widget-sample');
  if (!overlay || !sample) return;
  const { clientX: startX, clientY: startY, pointerId } = e;
  const initial = activeGroup(useDesktop.getState()).id;
  const controller = new AbortController();
  const { signal } = controller;
  let ghost: HTMLElement | undefined;
  let frame = 0;
  let scrollLimit: number | undefined;
  let x = startX,
    y = startY;

  function preview() {
    cancelAnimationFrame(frame);
    const area = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop-area]');
    const current = activeGroup(useDesktop.getState());
    const valid = area && area.dataset.dropArea === group.id && current.id === group.id;
    const drop = valid ? placement(area, current, item, x, y) : undefined;
    if (drop !== useUI.getState().widgetDrop) useUI.setState({ widgetDrop: drop });
    if (!valid) return;
    // 自由布局的占位符也会撑高页面，不能用增长后的高度无限向下滚动。
    scrollLimit ??= area.scrollHeight - area.clientHeight;
    const box = area.getBoundingClientRect();
    const dy = y < box.top + 36 ? -8 : y > box.bottom - 36 ? 8 : 0;
    if (dy && (dy < 0 ? area.scrollTop > 0 : area.scrollTop < scrollLimit - 1)) {
      frame = requestAnimationFrame(() => {
        area.scrollTop += dy;
        preview();
      });
    }
  }

  function move(ev: PointerEvent) {
    if (ev.pointerId !== pointerId) return;
    x = ev.clientX;
    y = ev.clientY;
    if (!ghost) {
      if (Math.hypot(x - startX, y - startY) < 7) return;
      // 点击仍可放大。拖动后吞掉指针松开生成的点击（包括按 Esc 取消后）。
      const swallow = (click: MouseEvent) => {
        if (!click.detail) return;
        click.preventDefault();
        click.stopImmediatePropagation();
      };
      source.addEventListener('click', swallow, { once: true, capture: true });
      window.addEventListener(
        'pointerdown',
        () => source.removeEventListener('click', swallow, true),
        { once: true, capture: true },
      );
      ghost = sample!.cloneNode(true) as HTMLElement;
      ghost.inert = true;
      ghost.setAttribute('aria-hidden', 'true');
      ghost.classList.add('pointer-events-none', 'shadow-xl', 'rounded-[22px]');
      Object.assign(ghost.style, {
        position: 'fixed',
        zIndex: '80',
        transformOrigin: 'center',
        opacity: '.84',
      });
      document.body.appendChild(ghost);
      document.body.classList.add('is-dragging');
      overlay!.classList.add('widget-placing');
      if (initial !== group.id) flushSync(() => useDesktop.getState().setActiveGroup(group.id));
    }
    const scale = Math.min(0.78, 210 / ghost.offsetWidth, 128 / ghost.offsetHeight);
    ghost.style.transform =
      'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) scale(' + scale + ')';
    preview();
  }

  function finish(commit = false) {
    controller.abort();
    cancelAnimationFrame(frame);
    if (!ghost) return;
    const drop = useUI.getState().widgetDrop;
    ghost.remove();
    document.body.classList.remove('is-dragging');
    useUI.setState({ widgetDrop: undefined });
    if (commit && drop) {
      onPlace(drop);
      if (!useUI.getState().modal) return;
    } else if (initial !== group.id) useDesktop.getState().setActiveGroup(initial);
    overlay!.classList.remove('widget-placing');
    source.focus({ preventScroll: true });
  }
  const cancel = () => finish();
  source.setPointerCapture(pointerId);
  source.addEventListener('pointermove', move, { signal });
  source.addEventListener('lostpointercapture', cancel, { signal });
  source.addEventListener('pointercancel', cancel, { signal });
  source.addEventListener(
    'pointerup',
    (ev) => {
      if (ev.pointerId !== pointerId) return;
      if (ghost && (ev.clientX !== x || ev.clientY !== y)) move(ev);
      finish(true);
    },
    { signal },
  );
  window.addEventListener('blur', cancel, { signal });
  window.addEventListener(
    'keydown',
    (ev) => {
      if (!ghost || ev.key !== 'Escape') return;
      ev.stopImmediatePropagation();
      ev.preventDefault();
      cancel();
    },
    { capture: true, signal },
  );
}
