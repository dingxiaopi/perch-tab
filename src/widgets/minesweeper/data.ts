import { defineConfig } from '../define';
import { isCount, type Rng } from '../gameKit';

export const LEVELS = {
  easy: { cols: 9, rows: 9, mines: 10 },
  normal: { cols: 14, rows: 12, mines: 26 },
  hard: { cols: 18, rows: 14, mines: 45 },
} as const;
export type Level = keyof typeof LEVELS;
export const LEVEL_KEYS = Object.keys(LEVELS) as Level[];

export interface Game {
  level: Level;
  /** 翻开第一格时才布雷，之前为空 */
  mines: number[];
  open: number[];
  flags: number[];
  /** 踩到的那一格 */
  hit?: number;
  seconds: number;
  /** 各难度最快用时（秒） */
  best: Partial<Record<Level, number>>;
}
export type Status = 'ready' | 'playing' | 'won' | 'lost';

export const newGame = (level: Level, best: Game['best'] = {}): Game => ({
  level,
  mines: [],
  open: [],
  flags: [],
  seconds: 0,
  best,
});

const isLevel = (v: unknown): v is Level =>
  typeof v === 'string' && LEVEL_KEYS.includes(v as Level);

function readCells(raw: unknown, total: number): number[] | null {
  if (!Array.isArray(raw) || !raw.every((i) => isCount(i) && i < total)) return null;
  return [...new Set(raw as number[])];
}

export const gameConfig = defineConfig<Game>({
  kind: 'minesweeper',
  scope: 'shared',
  initial: () => newGame('easy'),
  read: (raw) => {
    const g = raw as Partial<Game> | null;
    if (!g || typeof g !== 'object') return null;
    const best: Game['best'] = {};
    for (const k of LEVEL_KEYS) if (isCount(g.best?.[k])) best[k] = g.best[k];
    const level = isLevel(g.level) ? g.level : 'easy';
    const { cols, rows, mines: count } = LEVELS[level];
    const mines = readCells(g.mines, cols * rows);
    const open = readCells(g.open, cols * rows);
    const flags = readCells(g.flags, cols * rows);
    const hit = isCount(g.hit) && mines?.includes(g.hit) ? g.hit : undefined;
    // 局面对不上时只丢掉这一局，纪录留下
    if (
      !mines ||
      !open ||
      !flags ||
      (mines.length !== count && (mines.length || open.length)) ||
      open.some((i) => mines.includes(i))
    )
      return newGame(level, best);
    return { level, mines, open, flags, hit, seconds: isCount(g.seconds) ? g.seconds : 0, best };
  },
});

export function statusOf(g: Game): Status {
  if (g.hit !== undefined) return 'lost';
  if (!g.mines.length) return 'ready';
  const { cols, rows } = LEVELS[g.level];
  return g.open.length === cols * rows - g.mines.length ? 'won' : 'playing';
}

export function neighbors(level: Level, i: number): number[] {
  const { cols, rows } = LEVELS[level];
  const c = i % cols;
  const r = Math.floor(i / cols);
  const out: number[] = [];
  for (let y = Math.max(0, r - 1); y <= Math.min(rows - 1, r + 1); y++)
    for (let x = Math.max(0, c - 1); x <= Math.min(cols - 1, c + 1); x++)
      if (x !== c || y !== r) out.push(y * cols + x);
  return out;
}

/** 每格周围的雷数 */
export function countsOf(level: Level, mines: number[]): number[] {
  const { cols, rows } = LEVELS[level];
  const counts = Array<number>(cols * rows).fill(0);
  for (const m of mines) for (const n of neighbors(level, m)) counts[n]!++;
  return counts;
}

/** 避开第一下点的格子和它周围，保证开局能翻开一片 */
export function placeMines(level: Level, first: number, rng: Rng = Math.random): number[] {
  const { cols, rows, mines } = LEVELS[level];
  const safe = new Set([first, ...neighbors(level, first)]);
  const pool = Array.from({ length: cols * rows }, (_, i) => i).filter((i) => !safe.has(i));
  for (let i = 0; i < mines; i++) {
    const j = i + Math.floor(rng() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, mines);
}

function openCells(g: Game, start: number[]): Game {
  const mines = new Set(g.mines);
  const flags = new Set(g.flags);
  const hit = start.find((i) => mines.has(i) && !flags.has(i));
  if (hit !== undefined) return { ...g, hit };
  const counts = countsOf(g.level, g.mines);
  const open = new Set(g.open);
  const queue = start.slice();
  while (queue.length) {
    const i = queue.pop()!;
    if (open.has(i) || flags.has(i)) continue;
    open.add(i);
    if (!counts[i]) queue.push(...neighbors(g.level, i));
  }
  if (open.size === g.open.length) return g;
  const next = { ...g, open: [...open] };
  if (statusOf(next) !== 'won') return next;
  const prev = g.best[g.level];
  return {
    ...next,
    flags: g.mines,
    best: { ...g.best, [g.level]: prev === undefined ? g.seconds : Math.min(prev, g.seconds) },
  };
}

/** 翻开一格；点已翻开的数字且旗子数量对得上时，翻开周围其余的格子 */
export function reveal(g: Game, i: number, rng: Rng = Math.random): Game {
  const status = statusOf(g);
  if (status === 'won' || status === 'lost' || g.flags.includes(i)) return g;
  if (status === 'ready') return openCells({ ...g, mines: placeMines(g.level, i, rng) }, [i]);
  if (!g.open.includes(i)) return openCells(g, [i]);
  const around = neighbors(g.level, i);
  const flagged = around.filter((n) => g.flags.includes(n)).length;
  const count = around.filter((n) => g.mines.includes(n)).length;
  return count && flagged === count
    ? openCells(
        g,
        around.filter((n) => !g.flags.includes(n) && !g.open.includes(n)),
      )
    : g;
}

export function toggleFlag(g: Game, i: number): Game {
  const status = statusOf(g);
  if (status === 'won' || status === 'lost' || g.open.includes(i)) return g;
  return {
    ...g,
    flags: g.flags.includes(i) ? g.flags.filter((x) => x !== i) : [...g.flags, i],
  };
}
