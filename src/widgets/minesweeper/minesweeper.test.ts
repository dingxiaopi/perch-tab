import { describe, expect, it } from 'vitest';
import {
  countsOf,
  gameConfig,
  LEVEL_KEYS,
  LEVELS,
  neighbors,
  newGame,
  placeMines,
  reveal,
  statusOf,
  toggleFlag,
  type Game,
} from './data';

/** 固定局面：雷都在最下面一行和倒数第二行的最右边 */
const MINES = [71, 72, 73, 74, 75, 76, 77, 78, 79, 80];
const game = (over: Partial<Game> = {}): Game => ({ ...newGame('easy'), mines: MINES, ...over });

describe('minesweeper', () => {
  it('never puts a mine on or next to the first cell', () => {
    for (const level of LEVEL_KEYS) {
      const { cols, rows, mines } = LEVELS[level];
      for (const first of [0, cols - 1, cols * rows - 1, cols + 3]) {
        const placed = placeMines(level, first);
        expect(new Set(placed).size).toBe(mines);
        for (const i of [first, ...neighbors(level, first)]) expect(placed).not.toContain(i);
      }
    }
  });

  it('starts by opening an area', () => {
    const next = reveal(newGame('easy'), 40);
    expect(next.mines).toHaveLength(10);
    expect(next.open.length).toBeGreaterThan(8);
    expect(statusOf(next)).not.toBe('lost');
  });

  it('opens the empty area, wins, and records the best time', () => {
    const won = reveal(game({ seconds: 30, best: { easy: 50 } }), 0);
    expect(statusOf(won)).toBe('won');
    expect(won.open).toHaveLength(71);
    expect(won.best.easy).toBe(30);
    expect(won.flags).toEqual(MINES);
    expect(reveal(game({ seconds: 80, best: { easy: 50 } }), 0).best.easy).toBe(50);
  });

  it('loses on a mine, and flags protect a cell', () => {
    const lost = reveal(game(), 80);
    expect(statusOf(lost)).toBe('lost');
    expect(reveal(lost, 0)).toBe(lost);
    const flagged = toggleFlag(game(), 80);
    expect(reveal(flagged, 80)).toBe(flagged);
    expect(toggleFlag(flagged, 80).flags).toEqual([]);
  });

  it('opens around a number only when the flags match', () => {
    const counts = countsOf('easy', MINES);
    expect(counts[63]).toBe(2);
    const open = game({ open: [63] });
    expect(reveal(open, 63)).toBe(open);
    const good = reveal({ ...open, flags: [72, 73] }, 63);
    expect(good.open).toEqual(expect.arrayContaining([54, 55, 64]));
    expect(statusOf(reveal({ ...open, flags: [72, 64] }, 63))).toBe('lost');
  });

  it('drops an inconsistent board but keeps the records', () => {
    const best = { easy: 42 };
    expect(gameConfig.read({ ...game({ best }), open: [80] })).toEqual(newGame('easy', best));
    expect(gameConfig.read({ ...game({ best }), mines: [1] })).toEqual(newGame('easy', best));
    const ok = game({ best, open: [0], flags: [80], seconds: 7 });
    expect(gameConfig.read(ok)).toEqual(ok);
  });
});
