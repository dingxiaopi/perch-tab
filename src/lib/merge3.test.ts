import { describe, expect, it } from 'vitest';
import { merge3 } from './merge3';

const list = (...ids: string[]) => ids.map((id) => ({ id }));
const order = (v: unknown) => (v as Array<{ id: string }>).map((x) => x.id).join('');

describe('three-way merge', () => {
  it('takes the only side that changed', () => {
    expect(merge3({ a: 1 }, { a: 2 }, { a: 1 })).toEqual({ a: 2 });
    expect(merge3({ a: 1 }, { a: 1 }, { a: 3 })).toEqual({ a: 3 });
  });
  it('merges different keys, and prefers remote for the same key', () => {
    expect(merge3({ a: 1, b: 1, c: 1 }, { a: 2, b: 1, c: 5 }, { a: 1, b: 3, c: 6 })).toEqual({
      a: 2,
      b: 3,
      c: 6,
    });
  });
  it('deletes what one side removed, unless the other side edited it', () => {
    const base = [
      { id: 'a', t: 1 },
      { id: 'b', t: 1 },
    ];
    expect(merge3(base, [{ id: 'a', t: 1 }], [...base, { id: 'c', t: 1 }])).toEqual([
      { id: 'a', t: 1 },
      { id: 'c', t: 1 },
    ]);
    expect(
      merge3(
        base,
        [{ id: 'a', t: 1 }],
        [
          { id: 'a', t: 1 },
          { id: 'b', t: 2 },
        ],
      ),
    ).toContainEqual({ id: 'b', t: 2 });
  });
  it('follows the side that reordered and keeps additions near their neighbours', () => {
    const base = list('a', 'b', 'c');
    expect(order(merge3(base, list('c', 'a', 'b'), list('a', 'b', 'x', 'c')))).toBe('cabx');
    expect(order(merge3(base, list('n', 'a', 'b', 'c'), list('b', 'a', 'c')))).toBe('nbac');
  });
});
