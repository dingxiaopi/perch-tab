import { describe, expect, it } from 'vitest';
import { seeded } from '../gameKit';
import {
  conflictsOf,
  emptyGame,
  erase,
  gameConfig,
  hint,
  isWon,
  LEVELS,
  place,
  progressOf,
  startGame,
  toggleNote,
} from './data';
import { countSolutions, generate, solvableBySingles } from './generate';

const digits = (s: string) => Array.from(s, Number);
const made = generate('easy', seeded('test'));
const game = () => startGame(made, 'easy', { best: {}, wins: 0 });
const blanks = digits(made.puzzle).flatMap((n, i) => (n ? [] : [i]));
/** 除最后一格外全部填对 */
const almost = () =>
  blanks.slice(0, -1).reduce((g, i) => place(g, i, Number(made.solution[i])), game());
const last = blanks.at(-1)!;

describe('sudoku generator', () => {
  it.each(LEVELS)('%s puzzles have exactly one solution', (level) => {
    for (let k = 0; k < 12; k++) {
      const { puzzle, solution } = generate(level, seeded(level + k));
      const cells = digits(puzzle);
      expect(countSolutions(cells)).toBe(1);
      expect(conflictsOf(digits(solution)).size).toBe(0);
      expect(cells.every((n, i) => !n || n === Number(solution[i]))).toBe(true);
      if (level !== 'hard') expect(solvableBySingles(cells)).toBe(true);
      const givens = cells.filter(Boolean).length;
      expect(givens).toBeLessThanOrEqual({ easy: 41, normal: 36, hard: 32 }[level]);
    }
  });

  it('gives everyone the same daily puzzle', () => {
    const day = 'sudoku:2026-12-21';
    expect(generate('normal', seeded(day))).toEqual(generate('normal', seeded(day)));
    expect(generate('normal', seeded(day))).not.toEqual(generate('normal', seeded(day + 'x')));
  });

  it('detects puzzles with more than one solution', () => {
    expect(countSolutions(Array(81).fill(0))).toBe(2);
  });
});

describe('sudoku play', () => {
  it('places, clears, and protects given numbers', () => {
    const g = game();
    const i = blanks[0]!;
    const on = place(g, i, 5);
    expect(on.cells[i]).toBe(5);
    expect(place(on, i, 5).cells[i]).toBe(0);
    expect(erase(on, i).cells[i]).toBe(0);
    const given = digits(made.puzzle).findIndex(Boolean);
    expect(place(g, given, 1)).toBe(g);
    expect(erase(g, given)).toBe(g);
  });

  it('removes matching notes around a placed number', () => {
    const [a, b] = [blanks[0]!, blanks.find((j) => j !== blanks[0] && j < 9)!];
    expect(b).toBeDefined();
    const g = place(toggleNote(toggleNote(game(), b, 4), b, 6), a, 4);
    expect(g.notes[b]).toBe(1 << 6);
  });

  it('marks repeated numbers', () => {
    const cells = Array<number>(81).fill(0);
    cells[0] = cells[8] = cells[40] = 7;
    expect([...conflictsOf(cells)]).toEqual([0, 8]);
  });

  it('wins, and only records a best time without hints', () => {
    const g = { ...almost(), seconds: 90, day: '2026-12-21' };
    expect(isWon(g)).toBe(false);
    const won = place(g, last, Number(made.solution[last]));
    expect(isWon(won)).toBe(true);
    expect(won).toMatchObject({ wins: 1, best: { easy: 90 }, lastDaily: '2026-12-21' });
    expect(place(won, last, 1)).toBe(won);
    expect(hint(g, last)).toMatchObject({ wins: 1, hints: 1, best: {} });
    expect(progressOf(won)).toBe(100);
  });

  it('keeps the score when the board is damaged', () => {
    const won = { ...place(almost(), last, Number(made.solution[last])), seconds: 5 };
    expect(gameConfig.read(JSON.parse(JSON.stringify(won)))).toEqual(won);
    const stats = { best: won.best, wins: 1, lastDaily: undefined };
    for (const broken of [
      { ...won, solution: '1'.repeat(81) },
      { ...won, cells: [] },
      { ...won, puzzle: 'x' },
    ])
      expect(gameConfig.read(broken)).toEqual(emptyGame('easy', stats));
  });
});
