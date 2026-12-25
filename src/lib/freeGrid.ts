import { itemSize, parseSize, type Cell, type DesktopItem, type Group } from '@/store/types';

export function gridColumns(width: number, icon: number, gap: number) {
  const count = Math.floor((width + gap) / (icon + gap));
  return Number.isFinite(count) ? Math.max(1, Math.min(100, count)) : 1;
}

type Cells = Record<string, Cell>;

/** 默认可以自由摆放。旧数据留有坐标却没有开关，说明用户主动关过，继续自动排列。 */
export const isFree = (group: Pick<Group, 'free' | 'positions'>) => group.free ?? !group.positions;

/** 列数不足时另存一份，窄窗口里的拖动不会打乱宽屏布局。没有窄屏布局时沿用宽屏坐标。 */
export function savedCells(group: Group, columns: number, maxCols: number): Cells | undefined {
  return (columns < maxCols ? group.compact : undefined) ?? group.positions;
}

export const cellsPatch = (cells: Cells, compact: boolean) =>
  compact ? { compact: cells } : { positions: cells };

const ADD = 'add:';
/** 与浏览器自动排列一致的格子，含「添加」入口 */
function flowCells({ items, addIndex }: Group, columns: number, showAdd: boolean) {
  const flow = items.slice();
  if (showAdd)
    flow.splice(addIndex ?? items.length, 0, {
      id: ADD,
      type: 'site',
      name: '',
      url: '',
      icon: { mode: 'auto' },
    });
  const cells = arrange(flow, columns);
  // 只有一排网站时整排居中显示
  if (flow.length < columns && flow.every((it) => it.type === 'site')) {
    const shift = Math.floor((columns - flow.length) / 2);
    for (const id in cells) cells[id] = { ...cells[id]!, col: cells[id]!.col + shift };
  }
  return cells;
}

/** 屏幕上当前的位置。没拖过的分组由浏览器自动排列，首次松手时按这里的格子固定下来。 */
export function currentCells(group: Group, columns: number, maxCols: number, showAdd = false) {
  const saved = savedCells(group, columns, maxCols);
  if (saved) return arrange(group.items, columns, saved);
  const cells = flowCells(group, columns, showAdd);
  delete cells[ADD];
  return cells;
}

/** 首次固定时，「添加」也留在原地，不去填刚空出来的格子 */
export function currentAddCell(group: Group, columns: number, maxCols: number, showAdd: boolean) {
  if (!showAdd || group.addCell || savedCells(group, columns, maxCols)) return group.addCell;
  return flowCells(group, columns, showAdd)[ADD];
}

/** 先保留能放下的原位，再补齐空位。缩窄窗口只临时重排，不改持久化坐标。
 * 拖动时，被占位的同尺寸图标换到原位置，其余挪到最近的空位。 */
export function arrange(
  items: DesktopItem[],
  columns: number,
  saved: Record<string, Cell> = {},
  move?: { id: string; cell: Cell },
  reserved?: Cell,
) {
  const cells = new Map<string, Cell>();
  const occupied = new Set<number>();
  if (reserved && reserved.col < columns) occupied.add(reserved.row * columns + reserved.col);
  const cursors = new Map<string, number>();
  function place(item: DesktopItem, cell?: Cell) {
    const size = itemSize(item);
    const { cols, rows } = parseSize(size);
    const span = Math.min(columns, cols);
    function fits(col: number, row: number) {
      if (col + span > columns) return false;
      for (let y = row; y < row + rows; y++)
        for (let x = col; x < col + span; x++) if (occupied.has(y * columns + x)) return false;
      return true;
    }
    if (!cell) {
      let i = cursors.get(size) ?? 0;
      while (!fits(i % columns, Math.floor(i / columns))) i++;
      cell = { col: i % columns, row: Math.floor(i / columns) };
      cursors.set(size, i + 1);
    }
    if (!fits(cell.col, cell.row)) return;
    cells.set(item.id, cell);
    for (let y = cell.row; y < cell.row + rows; y++)
      for (let x = cell.col; x < cell.col + span; x++) occupied.add(y * columns + x);
  }
  /** 离原位置最近的空位，优先留在同一行 */
  function nearest(item: DesktopItem, from: Cell) {
    const { cols, rows } = parseSize(itemSize(item));
    const span = Math.min(columns, cols);
    let best: Cell | undefined;
    let cost = Infinity;
    for (let d = 0; d * 2 < cost; d++)
      for (const row of d ? [from.row - d, from.row + d] : [from.row]) {
        if (row < 0) continue;
        for (let col = 0; col + span <= columns; col++) {
          const next = d * 2 + Math.abs(col - from.col);
          if (next >= cost) continue;
          let free = true;
          for (let y = row; free && y < row + rows; y++)
            for (let x = col; x < col + span; x++) if (occupied.has(y * columns + x)) free = false;
          if (free) {
            best = { col, row };
            cost = next;
          }
        }
      }
    return best;
  }
  const dragged = move && items.find((i) => i.id === move.id);
  if (dragged) place(dragged, move.cell);
  for (const item of items)
    if (!cells.has(item.id) && Object.hasOwn(saved, item.id)) place(item, saved[item.id]);
  if (dragged) {
    const origin = saved[dragged.id];
    for (const item of items) {
      const from = saved[item.id];
      if (cells.has(item.id) || !from) continue;
      if (origin && itemSize(item) === itemSize(dragged)) place(item, origin);
      if (!cells.has(item.id)) place(item, nearest(item, from));
    }
  }
  for (const item of items) if (!cells.has(item.id)) place(item);
  return Object.fromEntries(cells) as Record<string, Cell>;
}

/** 先放置选中项，保持相对间距。越界时整组不动，被占位的图标自动补空。 */
export function moveSelection(
  items: DesktopItem[],
  columns: number,
  saved: Record<string, Cell> | undefined,
  ids: string[],
  dx: number,
  dy: number,
) {
  const selected = new Set(ids);
  const moving = items.filter((item) => selected.has(item.id));
  if (!moving.length) return null;
  const cells = arrange(items, columns, saved);
  for (const item of moving) {
    const cell = cells[item.id]!;
    const col = cell.col + dx;
    const row = cell.row + dy;
    const span = Math.min(columns, parseSize(itemSize(item)).cols);
    if (col < 0 || col + span > columns || row < 0 || row > 5000) return null;
    cells[item.id] = { col, row };
  }
  return arrange([...moving, ...items.filter((item) => !selected.has(item.id))], columns, cells);
}

/** 如果已有图标移到「添加」入口上，让入口临时回到空位，不挡住图标。 */
export function availableAddCell(
  cell: Cell | undefined,
  columns: number,
  items: DesktopItem[],
  cells?: Record<string, Cell>,
) {
  if (!cell || !cells || cell.col >= columns) return;
  for (const item of items) {
    const at = cells[item.id]!;
    const { cols, rows } = parseSize(itemSize(item));
    if (
      cell.col >= at.col &&
      cell.col < at.col + cols &&
      cell.row >= at.row &&
      cell.row < at.row + rows
    )
      return;
  }
  return cell;
}
