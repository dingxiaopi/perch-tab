import { describe, expect, it } from 'vitest';
import type { Dir } from '../gameKit';
import { canMove, cellsOf, fromCells, gameConfig, newTiles, slide, spawn } from './data';

const row = (...cells: number[]) => [...cells, ...Array<number>(12).fill(0)];
const move = (cells: number[], dir: Dir) => {
  const r = slide(fromCells(cells), dir);
  return { cells: cellsOf(r.tiles), gained: r.gained, moved: r.moved };
};

describe('2048', () => {
  it('merges each tile at most once per move', () => {
    expect(move(row(2, 2, 2, 2), 'left')).toEqual({
      cells: row(4, 4, 0, 0),
      gained: 8,
      moved: true,
    });
    expect(move(row(2, 2, 4, 0), 'left').cells).toEqual(row(4, 4, 0, 0));
    expect(move(row(2, 2, 2, 0), 'right').cells).toEqual(row(0, 0, 2, 4));
    expect(move(row(4, 0, 0, 4), 'left')).toMatchObject({ cells: row(8, 0, 0, 0), gained: 8 });
  });

  it('moves vertically', () => {
    const cells = Array<number>(16).fill(0);
    cells[1] = 2;
    cells[13] = 2;
    const down = move(cells, 'down').cells;
    expect(down[13]).toBe(4);
    expect(down.filter(Boolean)).toHaveLength(1);
    expect(move(cells, 'up').cells[1]).toBe(4);
  });

  it('reports a move that changes nothing', () => {
    expect(move(row(2, 4, 8, 16), 'left')).toMatchObject({ moved: false, gained: 0 });
  });

  it('spawns into empty cells only', () => {
    const full = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 0];
    expect(cellsOf(spawn(fromCells(full), () => 0.5))[15]).toBe(2);
    expect(cellsOf(spawn(fromCells(full), () => 0.95))[15]).toBe(4);
    expect(newTiles()).toHaveLength(2);
  });

  it('detects the end of the game', () => {
    const stuck = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2];
    expect(canMove(stuck)).toBe(false);
    expect(canMove([...stuck.slice(0, 15), 4])).toBe(true);
    expect(canMove([...stuck.slice(0, 15), 0])).toBe(true);
  });

  it('keeps the best score when the board is damaged', () => {
    expect(gameConfig.read({ cells: [3], score: 9, best: 500 })).toMatchObject({
      score: 0,
      best: 500,
    });
    expect(gameConfig.read({ cells: row(2, 3, 0, 0), best: 8 })!.cells.some(Boolean)).toBe(false);
    expect(gameConfig.read({ cells: row(2, 4, 0, 0), score: 40, best: 8 })).toMatchObject({
      score: 40,
      best: 40,
    });
  });
});
