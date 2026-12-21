import { itemSize, parseSize, type Cell, type DesktopItem } from '@/store/types';

export function gridColumns(width: number, icon: number, gap: number) {
  const count = Math.floor((width + gap) / (icon + gap));
  return Number.isFinite(count) ? Math.max(1, Math.min(100, count)) : 1;
}

/** 先保留能放下的原位，再补齐空位。缩窄窗口只临时重排，不改持久化坐标。 */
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
  const dragged = move && items.find((i) => i.id === move.id);
  if (dragged) place(dragged, move.cell);
  for (const item of items)
    if (!cells.has(item.id) && Object.hasOwn(saved, item.id)) place(item, saved[item.id]);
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
