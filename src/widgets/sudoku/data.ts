import { defineConfig } from '../define';
import { isCount } from '../gameKit';

export const LEVELS = ['easy', 'normal', 'hard'] as const;
export type Level = (typeof LEVELS)[number];

export interface Game {
  level: Level;
  /** 每日一题的日期 YYYY-MM-DD，普通局没有 */
  day?: string;
  /** 81 位数字，0 为空。没有棋局时是空字符串 */
  puzzle: string;
  solution: string;
  cells: number[];
  /** 候选数，按位存：第 n 位表示数字 n */
  notes: number[];
  seconds: number;
  hints: number;
  /** 没用提示时的最快用时（秒） */
  best: Partial<Record<Level, number>>;
  wins: number;
  /** 最近完成每日一题的日期 */
  lastDaily?: string;
}
export type Stats = Pick<Game, 'best' | 'wins' | 'lastDaily'>;

const digits = (s: string) => Array.from(s, Number);
const statsOf = ({ best, wins, lastDaily }: Stats): Stats => ({ best, wins, lastDaily });

export const emptyGame = (level: Level, stats: Stats = { best: {}, wins: 0 }): Game => ({
  level,
  puzzle: '',
  solution: '',
  cells: [],
  notes: [],
  seconds: 0,
  hints: 0,
  ...statsOf(stats),
});

export const startGame = (
  made: { puzzle: string; solution: string },
  level: Level,
  stats: Stats,
  day?: string,
): Game => ({
  ...emptyGame(level, stats),
  ...made,
  day,
  cells: digits(made.puzzle),
  notes: Array<number>(81).fill(0),
});

/** 每格所在的行、列、宫里的其他 20 格 */
export const PEERS: number[][] = Array.from({ length: 81 }, (_, i) => {
  const [r, c] = [Math.floor(i / 9), i % 9];
  const box = (n: number) => Math.floor(n / 3);
  return Array.from({ length: 81 }, (_, j) => j).filter((j) => {
    const [y, x] = [Math.floor(j / 9), j % 9];
    return j !== i && (y === r || x === c || (box(y) === box(r) && box(x) === box(c)));
  });
});

const isSolved = (cells: number[]) =>
  cells.every((n, i) => n >= 1 && n <= 9 && PEERS[i]!.every((j) => cells[j] !== n));

const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

export const gameConfig = defineConfig<Game>({
  kind: 'sudoku',
  scope: 'shared',
  initial: () => emptyGame('easy'),
  read: (raw) => {
    const g = raw as Partial<Game> | null;
    if (!g || typeof g !== 'object') return null;
    const level = LEVELS.includes(g.level!) ? g.level! : 'easy';
    const best: Game['best'] = {};
    for (const k of LEVELS) if (isCount(g.best?.[k])) best[k] = g.best[k];
    const stats: Stats = {
      best,
      wins: isCount(g.wins) ? g.wins : 0,
      lastDaily: isDay(g.lastDaily) ? g.lastDaily : undefined,
    };
    const { puzzle, solution, cells, notes } = g;
    // 题目对不上时只丢掉这一局，成绩留下
    if (
      typeof puzzle !== 'string' ||
      !/^\d{81}$/.test(puzzle) ||
      typeof solution !== 'string' ||
      !/^[1-9]{81}$/.test(solution) ||
      !isSolved(digits(solution)) ||
      !digits(puzzle).every((n, i) => !n || n === Number(solution[i])) ||
      !Array.isArray(cells) ||
      cells.length !== 81 ||
      !cells.every((n, i) => isCount(n) && n <= 9 && (puzzle[i] === '0' || n === +puzzle[i]!))
    )
      return emptyGame(level, stats);
    return {
      ...stats,
      level,
      day: isDay(g.day) ? g.day : undefined,
      puzzle,
      solution,
      cells,
      notes: Array.from({ length: 81 }, (_, i) =>
        isCount(notes?.[i]) && !cells[i] ? notes[i] & 0b1111111110 : 0,
      ),
      seconds: isCount(g.seconds) ? g.seconds : 0,
      hints: isCount(g.hints) ? g.hints : 0,
    };
  },
});

export const isGiven = (g: Game, i: number) => g.puzzle[i] !== '0';
export const isWon = (g: Game) => !!g.puzzle && g.cells.join('') === g.solution;

/** 与同行、同列或同宫重复的格子 */
export function conflictsOf(cells: number[]): Set<number> {
  const out = new Set<number>();
  cells.forEach((n, i) => {
    if (n && PEERS[i]!.some((j) => cells[j] === n)) out.add(i);
  });
  return out;
}

const editable = (g: Game, i: number) => !!g.puzzle && !isWon(g) && !isGiven(g, i);

/** 填一个数字；再填同一个数字则清空。同时擦掉周围格子里相同的候选数 */
export function place(g: Game, i: number, n: number): Game {
  if (!editable(g, i)) return g;
  const value = g.cells[i] === n ? 0 : n;
  const next: Game = {
    ...g,
    cells: g.cells.with(i, value),
    notes: g.notes.map((m, j) =>
      j === i ? 0 : value && PEERS[i]!.includes(j) ? m & ~(1 << value) : m,
    ),
  };
  return isWon(next) ? finish(next) : next;
}

function finish(g: Game): Game {
  const best = g.best[g.level];
  return {
    ...g,
    wins: g.wins + 1,
    lastDaily: g.day ?? g.lastDaily,
    best:
      g.hints || (best !== undefined && best <= g.seconds)
        ? g.best
        : { ...g.best, [g.level]: g.seconds },
  };
}

export function toggleNote(g: Game, i: number, n: number): Game {
  if (!editable(g, i) || g.cells[i]) return g;
  return { ...g, notes: g.notes.with(i, g.notes[i]! ^ (1 << n)) };
}

export function erase(g: Game, i: number): Game {
  if (!editable(g, i) || (!g.cells[i] && !g.notes[i])) return g;
  return { ...g, cells: g.cells.with(i, 0), notes: g.notes.with(i, 0) };
}

/** 直接填上正确答案，并记一次提示 */
export function hint(g: Game, i: number): Game {
  const answer = Number(g.solution[i]);
  if (!editable(g, i) || g.cells[i] === answer) return g;
  return place({ ...g, hints: g.hints + 1 }, i, answer);
}

/** 已填的比例，不含题目给出的数字 */
export function progressOf(g: Game): number {
  if (!g.puzzle) return 0;
  const total = digits(g.puzzle).filter((n) => !n).length;
  const filled = g.cells.filter((n, i) => n && !isGiven(g, i)).length;
  return Math.round((filled / total) * 100);
}
