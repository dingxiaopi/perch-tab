import { describe, expect, it } from 'vitest';
import {
  afterLastTile,
  inMergeZone,
  mergeZone,
  SWAP_COOLDOWN,
  SWAP_REARM_DISTANCE,
  swapSettled,
  type Rect,
} from './dragMath';

const rect = (left: number, top: number, w: number, h: number): Rect => ({
  left,
  top,
  width: w,
  height: h,
  right: left + w,
  bottom: top + h,
});

describe('merge zone', () => {
  const box = rect(100, 100, 60, 60); // 中心 (130,130)
  it('center counts, edges do not', () => {
    expect(inMergeZone(box, 130, 130, mergeZone(false))).toBe(true);
    expect(inMergeZone(box, 146, 130, mergeZone(false))).toBe(true); // 16 < 18
    expect(inMergeZone(box, 150, 130, mergeZone(false))).toBe(false); // 20 > 18：交换区
    expect(inMergeZone(box, 130, 101, mergeZone(false))).toBe(false);
  });
  it('big folders have a larger zone', () => {
    expect(inMergeZone(box, 152, 130, mergeZone(true))).toBe(true); // 22 < 25.2
    expect(mergeZone(true)).toBeGreaterThan(mergeZone(false));
  });
});

describe('swap anti-jitter', () => {
  const last = { id: 'a', x: 100, y: 100, t: 1000 };
  it('first swap is always allowed', () => {
    expect(swapSettled(undefined, 'a', 0, 0, 0)).toBe(true);
  });
  it('same target needs the pointer to move away first', () => {
    expect(swapSettled(last, 'a', 110, 100, 5000)).toBe(false);
    expect(swapSettled(last, 'a', 100 + SWAP_REARM_DISTANCE + 1, 100, 1001)).toBe(true);
  });
  it('another target waits for the cooldown', () => {
    expect(swapSettled(last, 'b', 100, 100, 1000 + SWAP_COOLDOWN - 1)).toBe(false);
    expect(swapSettled(last, 'b', 100, 100, 1000 + SWAP_COOLDOWN + 1)).toBe(true);
  });
});

describe('after last tile', () => {
  const last = rect(100, 100, 60, 80);
  it('below the last row', () => expect(afterLastTile(last, 0, 181)).toBe(true));
  it('right of it on the same row', () => expect(afterLastTile(last, 161, 120)).toBe(true));
  it('left of it on the same row', () => expect(afterLastTile(last, 50, 120)).toBe(false));
  it('above it', () => expect(afterLastTile(last, 300, 90)).toBe(false));
});
