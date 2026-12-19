import { describe, expect, it } from 'vitest';
import { dueAt, nextDue, parseTodoInput } from './todoInput';

// 2026-12-16 是周三
const now = new Date(2026, 11, 16, 10, 0);
const p = (s: string) => parseTodoInput(s, now);

describe('quick todo input', () => {
  it.each([
    ['周五交稿', '交稿', '2026-12-18'],
    ['交稿 周五', '交稿', '2026-12-18'],
    ['周三开会', '开会', '2026-12-16'],
    ['下周三 开会', '开会', '2026-12-23'],
    ['这周一复盘', '复盘', '2026-12-14'],
    ['明天，买牛奶', '买牛奶', '2026-12-17'],
    ['大后天出发', '出发', '2026-12-19'],
    ['3天后 取快递', '取快递', '2026-12-19'],
    ['两周后体检', '体检', '2026-12-30'],
    ['周末大扫除', '大扫除', '2026-12-19'],
    ['12月25日 圣诞聚餐', '圣诞聚餐', '2026-12-25'],
    ['1月3号交房租', '交房租', '2027-01-03'],
    ['2027-02-01 续费', '续费', '2027-02-01'],
    ['5号还信用卡', '还信用卡', '2027-01-05'],
    ['pay rent tomorrow', 'pay rent', '2026-12-17'],
    ['next Friday review', 'review', '2026-12-25'],
    ['call mom on Sunday', 'call mom', '2026-12-20'],
    ['Dec 25 dinner', 'dinner', '2026-12-25'],
    ['in 2 weeks checkup', 'checkup', '2026-12-30'],
  ])('%s', (input, text, due) => expect(p(input)).toEqual({ text, due }));

  it.each([
    ['明天下午3点开会', '开会', '2026-12-17', '15:00'],
    ['明天3点开会', '开会', '2026-12-17', '15:00'],
    ['明晚8点看电影', '看电影', '2026-12-17', '20:00'],
    ['今晚9点半 健身', '健身', '2026-12-16', '21:30'],
    ['周五 上午10点一刻 面试', '面试', '2026-12-18', '10:15'],
    ['15:30 开会', '开会', '2026-12-16', '15:30'],
    ['09:30 站会', '站会', '2026-12-17', '09:30'],
    ['standup tomorrow at 9am', 'standup', '2026-12-17', '09:00'],
    ['3:30pm tomorrow dentist', 'dentist', '2026-12-17', '15:30'],
  ])('%s', (input, text, due, time) => expect(p(input)).toEqual({ text, due, time }));

  it.each([
    ['每天喝水', { text: '喝水', due: '2026-12-16', repeat: 'daily' }],
    ['每周一 写周报', { text: '写周报', due: '2026-12-21', repeat: 'weekly' }],
    [
      '每个工作日 9:30 站会',
      { text: '站会', due: '2026-12-16', time: '09:30', repeat: 'weekdays' },
    ],
    ['每月31号 对账', { text: '对账', due: '2026-12-31', repeat: 'monthly' }],
    ['water plants every Monday', { text: 'water plants', due: '2026-12-21', repeat: 'weekly' }],
  ])('%s', (input, expected) => expect(p(input)).toEqual(expected));

  it.each([
    '买牛奶',
    '准备周五的材料',
    '周一到周五 值班',
    '3点建议整理',
    '2月30日 不存在',
    '明天',
    'plan birthday',
    '5号楼 取件',
    'sun cream',
    '时间管理',
    'v1.2.3 发布',
  ])('leaves "%s" alone', (input) => expect(p(input)).toEqual({ text: input }));
});

describe('repeating todos', () => {
  it('always moves past today, even when the task is long overdue', () => {
    expect(nextDue('2026-12-16', 'daily', now)).toBe('2026-12-17');
    expect(nextDue('2026-11-02', 'daily', now)).toBe('2026-12-17');
    expect(nextDue('2026-12-18', 'weekdays', now)).toBe('2026-12-21');
    expect(nextDue('2026-12-14', 'weekly', now)).toBe('2026-12-21');
    expect(nextDue('2026-11-23', 'weekly', now)).toBe('2026-12-21');
    expect(nextDue('2026-12-21', 'weekly', now)).toBe('2026-12-28');
    expect(nextDue('2027-01-31', 'monthly', now)).toBe('2027-03-31');
  });
  it('reminds only when a time is set', () => {
    expect(dueAt({ due: '2026-12-17' })).toBeNull();
    expect(dueAt({ due: '2026-12-17', time: '15:30' })).toBe(
      new Date(2026, 11, 17, 15, 30).getTime(),
    );
  });
});
