/**
 * 拖拽引擎（Pointer Events，自研，不用 HTML5 DnD）。
 *
 * 为什么自研：原生 DnD 的拖拽图是半透明截图、无法动画、也拿不到「悬停合并」的细粒度控制。
 * 这里的做法：
 *  - 按下后移动超过阈值才进入拖拽，否则就是普通点击；
 *  - 克隆被拖元素做「幽灵」跟随指针（直接改 transform，不触发 React 渲染）；
 *  - 默认自由摆放：虚线框标出落点，松手才写入坐标，其余图标不动；
 *  - 关闭自由布局的分组：原位置保留透明占位，指针进入其它图标边缘区 → 立即与之交换位置（重排数组），
 *    其余图标由 motion 的 layout 动画平滑让位；
 *  - 指针停在可合并图标的中心区 300ms → 进入「合并」态，松手即建文件夹/放入文件夹；
 *  - 悬停侧栏分组 450ms → 移入该分组并切换过去；
 *  - 从文件夹弹窗拖出边界 300ms → 移回桌面并关闭文件夹；
 *  - Esc 取消，恢复拖拽前的布局。
 */
import { containerItems, findItem, locate, tidyFolders } from '@/lib/layout';
import { useDesktop } from '@/store/desktop';
import { arrange, cellsPatch, currentAddCell, currentCells, isFree } from '@/lib/freeGrid';
import { useSettings } from '@/store/settings';
import { itemSize, parseSize, type TileSize, type Cell, type Group } from '@/store/types';
import { useUI } from '@/store/ui';
import { afterLastTile, inMergeZone, mergeZone, swapSettled } from './dragMath';

const START_DISTANCE = 6;
const MERGE_DELAY = 300;
const GROUP_HOVER_DELAY = 450;
const FOLDER_LEAVE_DELAY = 280;

interface Session {
  addGroupId?: string;
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  started: boolean;
  sourceEl: HTMLElement;
  ghost?: HTMLDivElement;
  offX: number;
  offY: number;
  snapshot: Group[];
  drop?: { groupId: string; columns: number; cell: Cell };
  marker?: HTMLDivElement;
  raf?: number;
  /** 当前悬停的图标（用于「进入即交换」，同一目标只交换一次） */
  hoverId?: string;
  swappedWith?: string;
  /** 上次交换的位置与时间：防止让位动画经过指针下方时来回抖动 */
  lastSwap?: { id: string; x: number; y: number; t: number };
  mergeCandidate?: string;
  mergeTimer?: ReturnType<typeof setTimeout>;
  mergeTarget?: string;
  groupHover?: string;
  groupTimer?: ReturnType<typeof setTimeout>;
  folderTimer?: ReturnType<typeof setTimeout>;
}

let s: Session | null = null;

const INTERACTIVE = 'input, textarea, select, [contenteditable="true"], [data-no-drag]';

export function isDragging() {
  return !!s?.started;
}

export function beginPointer(
  e: React.PointerEvent,
  id: string,
  tileEl: HTMLElement,
  addGroupId?: string,
) {
  if (e.button !== 0 || s) return;
  const target = e.target as HTMLElement;
  if (target.closest(INTERACTIVE)) return;
  if (e.pointerType === 'touch' && target.closest('[data-scroll]')) return;
  s = {
    addGroupId,
    id,
    pointerId: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    x: e.clientX,
    y: e.clientY,
    started: false,
    sourceEl: tileEl,
    offX: 0,
    offY: 0,
    snapshot: useDesktop.getState().groups,
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
  window.addEventListener('blur', onCancel);
  window.addEventListener('keydown', onKey, true);
}

function onMove(e: PointerEvent) {
  if (!s || e.pointerId !== s.pointerId) return;
  s.x = e.clientX;
  s.y = e.clientY;
  if (!s.started) {
    if (Math.hypot(s.x - s.startX, s.y - s.startY) < START_DISTANCE) return;
    start();
  }
  positionGhost();
  if (s.raf === undefined) {
    s.raf = requestAnimationFrame(() => {
      if (!s) return;
      s.raf = undefined;
      hitTest();
    });
  }
}

function start() {
  if (!s) return;
  const visual = (s.sourceEl.querySelector('.tile-wobble') as HTMLElement | null) ?? s.sourceEl;
  const rect = visual.getBoundingClientRect();
  s.offX = s.startX - rect.left;
  s.offY = s.startY - rect.top;
  const ghost = document.createElement('div');
  ghost.className = 'drag-ghost';
  ghost.inert = true;
  const clone = visual.cloneNode(true) as HTMLElement;
  clone.style.width = `${rect.width}px`;
  clone.style.height = `${rect.height}px`;
  clone.style.animation = 'none';
  clone.style.setProperty(
    '--widget-scale',
    getComputedStyle(visual).getPropertyValue('--widget-scale'),
  );
  clone.querySelectorAll('[data-tile-id]').forEach((n) => n.removeAttribute('data-tile-id'));
  ghost.appendChild(clone);
  document.body.appendChild(ghost);
  s.ghost = ghost;
  s.started = true;
  document.body.classList.add('is-dragging');
  window.getSelection()?.removeAllRanges();
  useUI.getState().closeMenu();
  useUI.getState().setDrag(s.id, null);
}

function positionGhost() {
  if (!s?.ghost) return;
  s.ghost.style.transform = `translate3d(${s.x - s.offX}px, ${s.y - s.offY}px, 0)`;
}

function clearMerge() {
  if (!s) return;
  clearTimeout(s.mergeTimer);
  s.mergeTimer = undefined;
  s.mergeCandidate = undefined;
  if (s.mergeTarget) {
    s.mergeTarget = undefined;
    useUI.getState().setDrag(s.id, null);
    setGhostScale(1.08);
  }
}

function setGhostScale(scale: number) {
  const inner = s?.ghost?.firstElementChild as HTMLElement | null;
  if (inner) inner.style.transform = `scale(${scale})`;
}

function clearGroupHover() {
  if (!s) return;
  clearTimeout(s.groupTimer);
  s.groupTimer = undefined;
  s.groupHover = undefined;
}

/** 新组件按中心落位，桌面已有图标保留抓取时的指针偏移。 */
export function freeGridTarget(
  grid: HTMLElement,
  size: TileSize,
  x: number,
  y: number,
  offX?: number,
  offY?: number,
) {
  const columns = Number(grid.dataset.freeCols);
  const style = getComputedStyle(grid);
  const icon = parseFloat(style.getPropertyValue('--icon'));
  const gap = parseFloat(style.columnGap);
  const rowGap = parseFloat(style.rowGap);
  const dx = icon + gap;
  const dy = parseFloat(style.gridAutoRows) + rowGap;
  const rect = grid.getBoundingClientRect();
  const left = rect.left + (rect.width - columns * dx + gap) / 2;
  const { cols, rows } = parseSize(size);
  const col = Math.max(
    0,
    Math.min(
      columns - cols,
      Math.round((x - (offX ?? (Math.min(cols, columns) * dx - gap) / 2) - left) / dx),
    ),
  );
  const row = Math.max(
    0,
    Math.min(5000, Math.round((y - (offY ?? (rows * dy - rowGap) / 2) - rect.top) / dy)),
  );
  if (!Number.isFinite(col + row)) return;
  return {
    columns,
    col,
    row,
    style: {
      display: 'block',
      left: left + col * dx + 'px',
      top: rect.top + row * dy + 'px',
      width: Math.min(cols, columns) * dx - gap + 'px',
      height: rows * dy - rowGap + 'px',
    },
  };
}

function previewCell(session: Session, group: Group, els: HTMLElement[]) {
  const area = els.find((el) => el.dataset.dropArea === group.id);
  const grid = area?.querySelector<HTMLElement>('[data-free-cols]');
  const item = group.items.find((it) => it.id === session.id);
  if (!grid || !item) return;
  const target = freeGridTarget(
    grid,
    itemSize(item),
    session.x,
    session.y,
    session.offX,
    session.offY,
  );
  if (!target) return;
  const { columns, col, row, style } = target;
  session.drop = { groupId: group.id, columns, cell: { col, row } };
  if (!session.marker) {
    session.marker = document.createElement('div');
    session.marker.className =
      'pointer-events-none fixed rounded-2xl border-2 border-dashed border-white/80 bg-white/20 shadow-lg';
    document.body.appendChild(session.marker);
  }
  Object.assign(session.marker.style, style);
}

function gridState(group: Group, columns: number) {
  const { maxCols, showAddTile } = useSettings.getState();
  return {
    base: currentCells(group, columns, maxCols, showAddTile),
    addCell: currentAddCell(group, columns, maxCols, showAddTile),
    compact: columns < maxCols,
  };
}

/** 「添加」只在当前分组内调位置，不参与文件夹合并或跨组移动。 */
function previewAdd(session: Session, group: Group | undefined) {
  const hit = document.elementFromPoint(session.x, session.y);
  const grid = hit
    ?.closest('[data-drop-area]')
    ?.querySelector<HTMLElement>('[data-drop-container]');
  if (!group || !grid || grid.dataset.dropContainer !== group.id) {
    useUI.setState({ addDrop: undefined });
    return;
  }
  const previous = useUI.getState().addDrop;
  if (isFree(group)) {
    const target = freeGridTarget(grid, '1x1', session.x, session.y, session.offX, session.offY);
    if (!target) return;
    const { col, row, columns } = target;
    if (previous?.cell?.col === col && previous.cell.row === row) return;
    const cell = { col, row };
    const { base, compact } = gridState(group, columns);
    const positions = arrange(group.items, columns, base, undefined, cell);
    useUI.setState({ addDrop: { groupId: group.id, cell, positions, compact } });
    return;
  }
  const tile = hit?.closest<HTMLElement>('[data-tile-id]');
  let index = group.items.length;
  if (tile && grid.contains(tile)) {
    const box = tile.getBoundingClientRect();
    index =
      group.items.findIndex((it) => it.id === tile.dataset.tileId) +
      Number(session.x > box.left + box.width / 2);
  } else if (hit?.closest('.tile') || hit === grid) return;
  if (index !== previous?.index) useUI.setState({ addDrop: { groupId: group.id, index } });
}

function hitTest() {
  if (!s) return;
  const desk = useDesktop.getState();
  const ui = useUI.getState();
  if (s.addGroupId)
    return previewAdd(
      s,
      desk.groups.find((group) => group.id === s!.addGroupId),
    );
  const loc = locate(desk.groups, s.id);
  if (!loc) return;
  const item = findItem(desk.groups, s.id)!;
  const containerId = loc.folderId ?? desk.groups[loc.groupIndex]!.id;
  const group = desk.groups[loc.groupIndex]!;
  const free = isFree(group) && !loc.folderId;
  s.drop = undefined;
  if (s.marker) s.marker.style.display = 'none';
  const els = document.elementsFromPoint(s.x, s.y) as HTMLElement[];

  // 1) 侧栏分组：悬停后移入
  const groupEl = els.find((el) => el.dataset.dropGroup)?.dataset.dropGroup;
  if (groupEl && !loc.folderId) {
    clearMerge();
    if (groupEl !== s.groupHover) {
      clearGroupHover();
      s.groupHover = groupEl;
      if (groupEl !== desk.activeGroupId) {
        s.groupTimer = setTimeout(() => {
          if (!s) return;
          const st = useDesktop.getState();
          const target = st.groups.find((g) => g.id === groupEl);
          if (!target) return;
          st.moveItem(s.id, groupEl, target.items.length);
          st.setActiveGroup(groupEl);
        }, GROUP_HOVER_DELAY);
      }
    }
    return;
  }
  clearGroupHover();

  // 2) 文件夹内拖出边界
  if (loc.folderId && ui.folderId) {
    const panel = document.querySelector<HTMLElement>('[data-folder-panel]');
    const r = panel?.getBoundingClientRect();
    const outside = !r || s.x < r.left || s.x > r.right || s.y < r.top || s.y > r.bottom;
    if (outside && !s.folderTimer) {
      s.folderTimer = setTimeout(() => {
        if (!s) return;
        s.folderTimer = undefined;
        const st = useDesktop.getState();
        const g = st.groups.find((x) => x.id === st.activeGroupId)!;
        const folderIndex = g.items.findIndex((x) => x.id === loc.folderId);
        // 自由摆放时放到末尾，避免把后面的图标整体推开
        st.moveItem(s.id, g.id, isFree(g) ? g.items.length : folderIndex + 1);
        useUI.getState().openFolder(null);
      }, FOLDER_LEAVE_DELAY);
    } else if (!outside && s.folderTimer) {
      clearTimeout(s.folderTimer);
      s.folderTimer = undefined;
    }
    if (outside) return;
  }

  // 3) 图标目标（只认同一容器内的）
  const tileEl = els.find(
    (el) =>
      el.dataset.tileId && el.dataset.tileId !== s!.id && el.dataset.container === containerId,
  );
  const targetId = tileEl?.dataset.tileId;
  if (targetId !== s.hoverId) {
    s.hoverId = targetId;
    s.swappedWith = undefined;
  }

  if (tileEl && targetId) {
    const target = findItem(desk.groups, targetId);
    const boxEl = tileEl.querySelector<HTMLElement>('[data-tile-box]') ?? tileEl;
    const box = boxEl.getBoundingClientRect();
    const canMerge =
      item.type === 'site' &&
      !loc.folderId &&
      (target?.type === 'site' || target?.type === 'folder');
    const zone = mergeZone(target?.type === 'folder' && target.size === '2x2');
    const inCenter = canMerge && inMergeZone(box, s.x, s.y, zone);

    if (inCenter) {
      if (s.mergeCandidate !== targetId) {
        clearMerge();
        s.mergeCandidate = targetId;
        s.mergeTimer = setTimeout(() => {
          if (!s || s.mergeCandidate !== targetId) return;
          s.mergeTarget = targetId;
          useUI.getState().setDrag(s.id, targetId);
          setGhostScale(0.86);
        }, MERGE_DELAY);
      }
      return;
    }
    clearMerge();

    if (free) return previewCell(s, group, els);
    const settled = swapSettled(s.lastSwap, targetId, s.x, s.y, performance.now());
    if (s.swappedWith !== targetId && settled) {
      const items = containerItems(desk.groups, containerId) ?? [];
      const to = items.findIndex((x) => x.id === targetId);
      if (to >= 0 && to !== loc.index) {
        desk.moveItem(s.id, containerId, to);
        s.swappedWith = targetId;
        s.lastSwap = { id: targetId, x: s.x, y: s.y, t: performance.now() };
      }
    }
    return;
  }
  clearMerge();

  if (free) return previewCell(s, group, els);
  // 4) 网格空白处：在最后一个图标之后 → 移到末尾
  // 指针在网格内空白处，或网格下方的页面空白区域
  const areaEl = els.find(
    (el) => el.dataset.dropContainer === containerId || el.dataset.dropArea === containerId,
  );
  const gridEl =
    areaEl?.dataset.dropContainer === containerId
      ? areaEl
      : areaEl?.querySelector<HTMLElement>(`[data-drop-container="${containerId}"]`);
  if (gridEl) {
    const tiles = gridEl.querySelectorAll<HTMLElement>(':scope > [data-tile-id]');
    const last = tiles[tiles.length - 1];
    if (last && last.dataset.tileId !== s.id) {
      if (afterLastTile(last.getBoundingClientRect(), s.x, s.y)) {
        const items = containerItems(desk.groups, containerId) ?? [];
        desk.moveItem(s.id, containerId, items.length - 1);
      }
    }
  }
}

function onUp(e: PointerEvent) {
  if (!s || e.pointerId !== s.pointerId) return;
  if (!s.started) return cleanup();
  // 吞掉松手后紧跟的 click，避免拖完误打开网站
  const swallow = (ev: MouseEvent) => {
    ev.stopPropagation();
    ev.preventDefault();
  };
  window.addEventListener('click', swallow, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0);
  if (s.raf !== undefined) hitTest();
  finish(false);
}

function onCancel() {
  if (s?.started) finish(true);
  else cleanup();
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && s?.started) {
    e.preventDefault();
    e.stopPropagation();
    finish(true);
  }
}

function finish(cancelled: boolean) {
  if (!s) return;
  const sess = s;
  const desk = useDesktop.getState();
  clearTimeout(sess.groupTimer);
  clearTimeout(sess.folderTimer);
  clearTimeout(sess.mergeTimer);

  if (sess.addGroupId) {
    const { addDrop } = useUI.getState();
    const group = desk.groups.find((g) => g.id === sess.addGroupId);
    if (!cancelled && group && addDrop) {
      const { index, cell, positions, compact } = addDrop;
      const addIndex = index === group.items.length ? undefined : index;
      if (cell || group.addIndex !== addIndex) {
        desk.checkpoint();
        desk.updateGroup(
          group.id,
          cell ? { addCell: cell, ...cellsPatch(positions!, !!compact) } : { addIndex },
        );
      }
    }
    useUI.setState({ addDrop: undefined });
    cleanup();
    useUI.getState().setDrag(null);
    return;
  }

  let flyTo: string = sess.id;
  let merged = false;
  if (cancelled) {
    desk.replaceGroups(sess.snapshot);
  } else if (sess.mergeTarget) {
    const folderId = desk.mergeItems(sess.id, sess.mergeTarget);
    if (folderId) {
      merged = true;
      flyTo = folderId;
    }
  }
  if (!cancelled && !merged && sess.drop) {
    const { groupId, columns, cell } = sess.drop;
    const group = desk.groups.find((g) => g.id === groupId);
    if (group && isFree(group) && group.items.some((it) => it.id === sess.id)) {
      const { base, addCell, compact } = gridState(group, columns);
      const from = base[sess.id];
      // 放回原处不算改动，没拖过的分组继续自动排列
      if (from?.col !== cell.col || from.row !== cell.row)
        desk.updateGroup(groupId, {
          ...(addCell && { addCell }),
          ...cellsPatch(arrange(group.items, columns, base, { id: sess.id, cell }), compact),
        });
    }
  }
  // 拖出后可能只剩一个图标的文件夹，自动解散
  const tidy = tidyFolders(useDesktop.getState().groups);
  if (tidy !== useDesktop.getState().groups) {
    useDesktop.getState().replaceGroups(tidy);
    const fid = useUI.getState().folderId;
    if (fid && !findItem(tidy, fid)) useUI.getState().openFolder(null);
  }
  if (!cancelled && useDesktop.getState().groups !== sess.snapshot) {
    useDesktop.setState((st) => ({ undoStack: [...st.undoStack.slice(-19), sess.snapshot] }));
  }

  const ghost = sess.ghost;
  cleanup({ animateGhost: true });
  if (!ghost) return useUI.getState().setDrag(null, null);

  // 幽灵飞回最终位置（合并时缩小融入文件夹）
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(`[data-tile-id="${flyTo}"] .tile-wobble`);
      const inner = ghost.firstElementChild as HTMLElement | null;
      ghost.style.transition = 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1), opacity 220ms';
      if (el && inner) {
        const r = el.getBoundingClientRect();
        if (merged) {
          const gw = inner.offsetWidth;
          const gh = inner.offsetHeight;
          ghost.style.transform = `translate3d(${r.left + r.width / 2 - gw / 2}px, ${r.top + r.height / 2 - gh / 2}px, 0)`;
          inner.style.transform = 'scale(0.3)';
          ghost.style.opacity = '0';
        } else {
          ghost.style.transform = `translate3d(${r.left}px, ${r.top}px, 0)`;
          inner.style.transform = 'scale(1)';
          inner.style.filter = 'none';
        }
      } else {
        ghost.style.opacity = '0';
      }
      setTimeout(() => {
        ghost.remove();
        useUI.getState().setDrag(null, null);
      }, 240);
    }),
  );
}

function cleanup({ animateGhost = false } = {}) {
  // 只有播放归位动画的图标会延迟移除，其余拖动预览在结束时立即清理。
  if (!animateGhost) s?.ghost?.remove();
  s?.marker?.remove();
  if (s?.raf !== undefined) cancelAnimationFrame(s.raf);
  s = null;
  document.body.classList.remove('is-dragging');
  window.removeEventListener('pointermove', onMove);
  window.removeEventListener('pointerup', onUp);
  window.removeEventListener('pointercancel', onCancel);
  window.removeEventListener('blur', onCancel);
  window.removeEventListener('keydown', onKey, true);
}
