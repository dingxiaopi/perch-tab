import { describe, expect, it } from 'vitest';
import { readSteps, splitSteps, stepCount } from './todoSteps';

describe('todo steps', () => {
  it('keeps valid steps and drops damaged or repeated ones', () => {
    const a = { id: 'a', text: 'A', done: true };
    expect(readSteps([a, a, null, 1, { id: 'b' }, { id: 'c', text: ' ' }])).toEqual([a]);
    expect(readSteps([{ id: 'a', text: 'A', done: 'yes' }])![0]!.done).toBe(false);
    for (const raw of [undefined, null, {}, 'x', [], [null]])
      expect(readSteps(raw)).toBeUndefined();
  });

  it('counts progress only when there are steps', () => {
    expect(stepCount({})).toBeUndefined();
    expect(
      stepCount({
        steps: [
          { id: 'a', text: 'A', done: true },
          { id: 'b', text: 'B', done: false },
        ],
      }),
    ).toEqual({ done: 1, total: 2 });
  });

  it('splits a pasted checklist without eating numbers that belong to the text', () => {
    expect(
      splitSteps('- [ ] 订机票\n- [x] 订酒店\n\n1. 换汇\r\n2、买保险\n• 收拾行李\n[ ] 打车'),
    ).toEqual(['订机票', '订酒店', '换汇', '买保险', '收拾行李', '打车']);
    expect(splitSteps('3.5 寸软盘\n2026 年计划\n-5 度的外套')).toEqual([
      '3.5 寸软盘',
      '2026 年计划',
      '-5 度的外套',
    ]);
  });
});
