import { defineConfig } from '../define';
import { isCount, type Dir, type Rng } from '../gameKit';

export interface Game {
  /** 16 格，从左到右、从上到下，0 为空 */
  cells: number[];
  score: number;
  best: number;
  /** 已经达成 2048 并选择继续 */
  won: boolean;
}

export interface Tile {
  id: number;
  value: number;
  cell: number;
  /** 刚出现 */
  fresh?: boolean;
  /** 刚由两个合并而成 */
  merged?: boolean;
  /** 被合并掉的那一个，滑到位后就消失 */
  ghost?: boolean;
}

export const GOAL = 2048;
const MAX = 131072;
const EMPTY = Array<number>(16).fill(0);

const isTile = (v: unknown) =>
  v === 0 || (isCount(v) && v >= 2 && v <= MAX && Number.isInteger(Math.log2(v)));

export const gameConfig = defineConfig<Game>({
  kind: 'game2048',
  scope: 'shared',
  initial: () => ({ cells: EMPTY, score: 0, best: 0, won: false }),
  read: (raw) => {
    const g = raw as Partial<Game> | null;
    if (!g || typeof g !== 'object') return null;
    const best = isCount(g.best) ? g.best : 0;
    // 棋盘损坏时只丢掉这一局，最高分留下
    if (!Array.isArray(g.cells) || g.cells.length !== 16 || !g.cells.every(isTile))
      return { cells: EMPTY, score: 0, best, won: false };
    const score = isCount(g.score) ? g.score : 0;
    return { cells: g.cells, score, best: Math.max(best, score), won: g.won === true };
  },
});

let seq = 0;
const tile = (value: number, cell: number, fresh = false): Tile => ({
  id: ++seq,
  value,
  cell,
  fresh,
});

export const fromCells = (cells: number[]): Tile[] =>
  cells.flatMap((value, cell) => (value ? [tile(value, cell)] : []));

export function cellsOf(tiles: Tile[]): number[] {
  const cells = EMPTY.slice();
  for (const x of tiles) if (!x.ghost) cells[x.cell] = x.value;
  return cells;
}

/** 在随机空格里放一个 2，偶尔是 4 */
export function spawn(tiles: Tile[], rng: Rng = Math.random): Tile[] {
  const empty = cellsOf(tiles).flatMap((v, i) => (v ? [] : [i]));
  if (!empty.length) return tiles;
  const cell = empty[Math.floor(rng() * empty.length)]!;
  return [...tiles, tile(rng() < 0.9 ? 2 : 4, cell, true)];
}

export const newTiles = (rng: Rng = Math.random) => spawn(spawn([], rng), rng);

/** 沿移动方向从前到后的四格 */
function line(dir: Dir, i: number): number[] {
  const cells = [0, 1, 2, 3].map((k) =>
    dir === 'left' || dir === 'right' ? i * 4 + k : k * 4 + i,
  );
  return dir === 'right' || dir === 'down' ? cells.reverse() : cells;
}

export function slide(tiles: Tile[], dir: Dir) {
  const at = new Map(tiles.filter((x) => !x.ghost).map((x) => [x.cell, x]));
  const next: Tile[] = [];
  let gained = 0;
  let moved = false;
  for (let i = 0; i < 4; i++) {
    const cells = line(dir, i);
    let filled = 0;
    let last: Tile | undefined;
    for (const cell of cells) {
      const cur = at.get(cell);
      if (!cur) continue;
      if (last && !last.merged && last.value === cur.value) {
        last.value *= 2;
        last.merged = true;
        gained += last.value;
        next.push({ id: cur.id, value: cur.value, cell: last.cell, ghost: true });
        moved = true;
        continue;
      }
      last = { id: cur.id, value: cur.value, cell: cells[filled++]! };
      if (last.cell !== cur.cell) moved = true;
      next.push(last);
    }
  }
  return { tiles: next, gained, moved };
}

export function canMove(cells: number[]): boolean {
  return cells.some(
    (v, i) => !v || (i % 4 < 3 && v === cells[i + 1]) || (i < 12 && v === cells[i + 4]),
  );
}
