import { defineConfig } from '../define';
import { isCount, type Dir, type Rng } from '../gameKit';

export const COLS = 18;
export const ROWS = 14;
/** 每走一格的毫秒数 */
export const SPEEDS = { slow: 190, normal: 130, fast: 85 } as const;
export type Speed = keyof typeof SPEEDS;
export const SPEED_KEYS = Object.keys(SPEEDS) as Speed[];

export interface SnakeConfig {
  best: number;
  speed: Speed;
}

export const snakeConfig = defineConfig<SnakeConfig>({
  kind: 'snake',
  scope: 'shared',
  initial: () => ({ best: 0, speed: 'normal' }),
  read: (raw) => {
    const c = raw as Partial<SnakeConfig> | null;
    if (!c || typeof c !== 'object') return null;
    return {
      best: isCount(c.best) ? c.best : 0,
      speed: SPEED_KEYS.includes(c.speed!) ? c.speed! : 'normal',
    };
  },
});

export interface Snake {
  /** 从头到尾的格子编号 */
  body: number[];
  dir: Dir;
  /** 没有空位时为 -1 */
  food: number;
  score: number;
  over?: 'crash' | 'full';
}

const DELTA: Record<Dir, [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};
const OPPOSITE: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

/** 能否从 from 转到 to：不能原地掉头，重复方向也忽略 */
export const canTurn = (from: Dir, to: Dir) => from !== to && OPPOSITE[from] !== to;

function placeFood(body: number[], rng: Rng): number {
  const taken = new Set(body);
  const free = Array.from({ length: COLS * ROWS }, (_, i) => i).filter((i) => !taken.has(i));
  return free.length ? free[Math.floor(rng() * free.length)]! : -1;
}

export function newSnake(rng: Rng = Math.random): Snake {
  const head = Math.floor(ROWS / 2) * COLS + 5;
  const body = [head, head - 1, head - 2];
  return { body, dir: 'right', food: placeFood(body, rng), score: 0 };
}

export function step(s: Snake, dir: Dir, rng: Rng = Math.random): Snake {
  if (s.over) return s;
  const head = s.body[0]!;
  const x = (head % COLS) + DELTA[dir][0];
  const y = Math.floor(head / COLS) + DELTA[dir][1];
  if (x < 0 || x >= COLS || y < 0 || y >= ROWS) return { ...s, dir, over: 'crash' };
  const next = y * COLS + x;
  const eating = next === s.food;
  // 没吃到东西时尾巴会让开，所以可以走进尾巴刚离开的格子
  const rest = eating ? s.body : s.body.slice(0, -1);
  if (rest.includes(next)) return { ...s, dir, over: 'crash' };
  const body = [next, ...rest];
  if (!eating) return { ...s, dir, body };
  const food = placeFood(body, rng);
  return { body, dir, food, score: s.score + 1, over: food < 0 ? 'full' : undefined };
}
