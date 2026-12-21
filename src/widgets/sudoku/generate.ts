/** 出题。按候选数位图求解，保证每道题只有一个解。 */
import type { Rng } from '../gameKit';
import { PEERS, type Level } from './data';

const ALL = 0b1111111110;
const single = (mask: number) => (mask & (mask - 1)) === 0;
const bits = (mask: number) => [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => mask & (1 << n));
const count = (mask: number) => {
  let n = 0;
  for (let m = mask; m; m &= m - 1) n++;
  return n;
};
const digitOf = (mask: number) => 31 - Math.clz32(mask);

const candidates = (cells: number[], i: number) =>
  PEERS[i]!.reduce((mask, j) => mask & ~(1 << cells[j]!), ALL);

export function shuffle<T>(list: T[], rng: Rng): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

/** 从候选最少的格子开始试，数到 limit 个解为止。cells 会停在最后找到的解上 */
function search(cells: number[], limit: number, rng?: Rng): number {
  let best = -1;
  let options = 0;
  let fewest = 10;
  for (let i = 0; i < 81 && fewest > 1; i++) {
    if (cells[i]) continue;
    const mask = candidates(cells, i);
    const n = count(mask);
    if (n < fewest) [best, options, fewest] = [i, mask, n];
  }
  if (best < 0) return 1;
  let found = 0;
  const order = rng ? shuffle(bits(options), rng) : bits(options);
  for (const n of order) {
    cells[best] = n;
    found += search(cells, limit - found, rng);
    if (found >= limit) return found;
  }
  cells[best] = 0;
  return found;
}

export const countSolutions = (cells: number[], limit = 2) => search(cells.slice(), limit);

const UNITS: number[][] = Array.from({ length: 9 }, (_, k) => k).flatMap((k) => [
  Array.from({ length: 9 }, (_, j) => k * 9 + j),
  Array.from({ length: 9 }, (_, j) => j * 9 + k),
  Array.from(
    { length: 9 },
    (_, j) => (Math.floor(k / 3) * 3 + Math.floor(j / 3)) * 9 + (k % 3) * 3 + (j % 3),
  ),
]);

/** 只靠「这格只能填它」和「它只能填这格」能否解完。用来控制简单和普通的难度 */
export function solvableBySingles(puzzle: number[]): boolean {
  const cells = puzzle.slice();
  for (let changed = true; changed;) {
    changed = false;
    const masks = cells.map((n, i) => (n ? 0 : candidates(cells, i)));
    const i = masks.findIndex((m) => m && single(m));
    if (i >= 0) {
      cells[i] = digitOf(masks[i]!);
      changed = true;
      continue;
    }
    for (const unit of UNITS) {
      let once = 0;
      let twice = 0;
      for (const j of unit) {
        twice |= once & masks[j]!;
        once |= masks[j]!;
      }
      const only = once & ~twice;
      if (!only) continue;
      const n = digitOf(only);
      cells[unit.find((j) => masks[j]! & (1 << n))!] = n;
      changed = true;
      break;
    }
  }
  return cells.every(Boolean);
}

const GIVENS: Record<Level, number> = { easy: 40, normal: 32, hard: 27 };

export function generate(level: Level, rng: Rng = Math.random) {
  const solution = Array<number>(81).fill(0);
  search(solution, 1, rng);
  const cells = solution.slice();
  let givens = 81;
  // 成对挖空，题面保持中心对称
  for (const i of shuffle(
    Array.from({ length: 41 }, (_, i) => i),
    rng,
  )) {
    const pair = i === 40 ? [40] : [i, 80 - i];
    if (givens - pair.length < GIVENS[level]) continue;
    for (const j of pair) cells[j] = 0;
    const ok = level === 'hard' ? countSolutions(cells) === 1 : solvableBySingles(cells);
    if (ok) givens -= pair.length;
    else for (const j of pair) cells[j] = solution[j]!;
  }
  return { puzzle: cells.join(''), solution: solution.join('') };
}
