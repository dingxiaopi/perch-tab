import { expect, it } from 'vitest';
import { choose, decideConfig, splitItems } from './data';

it('cleans up options', () => {
  expect(splitItems(' 面 \n\n饭\n面\n')).toEqual(['面', '饭']);
  expect(
    splitItems('x\n'.repeat(3) + Array.from({ length: 99 }, (_, i) => i).join('\n')),
  ).toHaveLength(60);
});

it('never repeats the last pick when there is another option', () => {
  const items = ['a', 'b', 'c'];
  for (const r of [0, 0.3, 0.6, 0.999])
    expect(choose({ title: '', items, last: 'b' }, () => r)).not.toBe('b');
  expect(choose({ title: '', items: ['a'], last: 'a' })).toBe('a');
  expect(choose({ title: '', items: [] })).toBeUndefined();
});

it('forgets a pick that is no longer an option', () => {
  expect(decideConfig.read({ title: 'x', items: ['a', 3, 'b'], last: 'gone' })).toEqual({
    title: 'x',
    items: ['a', 'b'],
  });
});
