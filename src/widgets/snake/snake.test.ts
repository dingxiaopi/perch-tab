import { describe, expect, it } from 'vitest';
import { canTurn, COLS, newSnake, ROWS, snakeConfig, step, type Snake } from './data';

const at = (x: number, y: number) => y * COLS + x;
const snake = (over: Partial<Snake> = {}): Snake => ({
  body: [at(5, 5), at(4, 5), at(3, 5)],
  dir: 'right',
  food: at(0, 0),
  score: 0,
  ...over,
});

describe('snake', () => {
  it('moves forward and turns', () => {
    expect(step(snake(), 'right').body).toEqual([at(6, 5), at(5, 5), at(4, 5)]);
    expect(step(snake(), 'up').body[0]).toBe(at(5, 4));
    expect(canTurn('right', 'left')).toBe(false);
    expect(canTurn('right', 'right')).toBe(false);
    expect(canTurn('right', 'up')).toBe(true);
  });

  it('grows and places new food off the body', () => {
    const next = step(snake({ food: at(6, 5) }), 'right', () => 0);
    expect(next.body).toHaveLength(4);
    expect(next.score).toBe(1);
    expect(next.body).not.toContain(next.food);
    expect(newSnake().body).not.toContain(newSnake().food);
  });

  it('crashes into walls and itself, but may follow its own tail', () => {
    expect(step(snake({ body: [at(COLS - 1, 5), at(COLS - 2, 5)] }), 'right').over).toBe('crash');
    expect(step(snake({ body: [at(3, ROWS - 1), at(3, ROWS - 2)] }), 'down').over).toBe('crash');
    const square = [at(5, 5), at(5, 6), at(6, 6), at(6, 5)];
    expect(step(snake({ body: square }), 'right').over).toBeUndefined();
    expect(step(snake({ body: [...square, at(7, 5)] }), 'right').over).toBe('crash');
  });

  it('ends when the board is full', () => {
    const body = Array.from({ length: COLS * ROWS - 1 }, (_, i) => i + 1);
    const done = step(snake({ body, food: 0, dir: 'left' }), 'left');
    expect(done).toMatchObject({ over: 'full', food: -1 });
  });

  it('repairs settings', () => {
    expect(snakeConfig.read({ best: -3, speed: 'warp' })).toEqual({ best: 0, speed: 'normal' });
    expect(snakeConfig.read({ best: 12, speed: 'fast' })).toEqual({ best: 12, speed: 'fast' });
  });
});
