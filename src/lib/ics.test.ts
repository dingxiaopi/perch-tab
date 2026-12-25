import { describe, expect, it, vi } from 'vitest';
import { calendarUrl, expandIcs, parseIcs } from './ics';

const cal = (...events: string[]) =>
  [
    'BEGIN:VCALENDAR',
    ...events.map((e) => `BEGIN:VEVENT\n${e.trim()}\nEND:VEVENT`),
    'END:VCALENDAR',
  ]
    .join('\n')
    .replace(/\n/g, '\r\n');
const range = (text: string, from: [number, number, number], to: [number, number, number]) =>
  expandIcs(
    parseIcs(text),
    new Date(from[0], from[1] - 1, from[2]),
    new Date(to[0], to[1] - 1, to[2]),
  );
const days = (text: string, from: [number, number, number], to: [number, number, number]) =>
  range(text, from, to).map((x) => x.day.slice(5));
/** 期望值用真实时刻换算成本机时间，测试不依赖运行环境的时区 */
const localTime = (utc: string) => new Date(utc).toTimeString().slice(0, 5);

describe('ics', () => {
  it('reads folded, escaped and quoted lines, and skips nested alarms', () => {
    const text = cal(
      'UID:1\nDTSTART;X-A="a:b;c";VALUE=DATE:20261216\nSUMMARY:周会\\, 第\n 二次\\nB\nBEGIN:VALARM\nSUMMARY:提醒\nEND:VALARM',
    );
    expect(range(text, [2026, 12, 1], [2026, 12, 31])).toEqual([
      { title: '周会, 第二次 B', day: '2026-12-16' },
    ]);
  });

  it('expands old repeats only around the visible days, still counting the earlier ones', () => {
    const text = cal(
      'UID:1\nDTSTART;TZID=America/New_York:20160104T090000\nRRULE:FREQ=DAILY;COUNT=4009\nSUMMARY:x',
      'UID:2\nDTSTART;TZID=America/New_York:20160104T090000\nRRULE:FREQ=WEEKLY;UNTIL=20201231T000000Z\nSUMMARY:ended',
    );
    const format = vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts');
    // 第 4009 次是 2026-12-25
    expect(days(text, [2026, 12, 23], [2026, 12, 31])).toEqual(['12-23', '12-24', '12-25']);
    expect(format.mock.calls.length).toBeLessThan(40);
    format.mockRestore();
  });

  it('converts time zones and follows daylight saving in repeats', () => {
    const text = cal(
      'UID:1\nDTSTART;TZID=America/New_York:20261028T090000\nRRULE:FREQ=WEEKLY;COUNT=2\nSUMMARY:x',
      'UID:2\nDTSTART;TZID=China Standard Time:20261028T090000\nSUMMARY:y',
      'UID:3\nDTSTART:20261028T120000Z\nSUMMARY:z',
    );
    const list = range(text, [2026, 10, 26], [2026, 11, 8]);
    expect(list.filter((x) => x.title === 'x').map((x) => x.time)).toEqual([
      localTime('2026-10-28T13:00:00Z'),
      // 11 月 1 日夏令时结束
      localTime('2026-11-04T14:00:00Z'),
    ]);
    expect(list.find((x) => x.title === 'y')!.time).toBe(localTime('2026-10-28T01:00:00Z'));
    expect(list.find((x) => x.title === 'z')!.time).toBe(localTime('2026-10-28T12:00:00Z'));
  });

  it('spans multi-day events and treats DTEND as exclusive', () => {
    const text = cal('UID:1\nDTSTART;VALUE=DATE:20261230\nDTEND;VALUE=DATE:20270102\nSUMMARY:旅行');
    expect(days(text, [2026, 12, 31], [2027, 1, 5])).toEqual(['12-31', '01-01']);
  });

  it.each([
    ['FREQ=DAILY;INTERVAL=2;COUNT=3', ['12-01', '12-03', '12-05']],
    ['FREQ=WEEKLY;BYDAY=TU,TH;UNTIL=20261210', ['12-01', '12-03', '12-08', '12-10']],
    ['FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TU', ['12-01', '12-14', '12-15', '12-28', '12-29']],
    ['FREQ=MONTHLY;BYDAY=2WE', ['12-09']],
    ['FREQ=MONTHLY;BYDAY=-1FR', ['12-25']],
    ['FREQ=MONTHLY;BYMONTHDAY=-1', ['12-31']],
    ['FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1', ['12-31']],
    ['FREQ=YEARLY', ['12-01']],
    ['FREQ=HOURLY', ['12-01']],
  ])('%s', (rule, expected) => {
    const text = cal(`UID:1\nDTSTART;VALUE=DATE:20261201\nRRULE:${rule}\nSUMMARY:x`);
    expect(days(text, [2026, 12, 1], [2026, 12, 31])).toEqual(expected);
  });

  it('skips months without the 31st, and reaches far from the start', () => {
    const text = cal('UID:1\nDTSTART;VALUE=DATE:20160131\nRRULE:FREQ=MONTHLY\nSUMMARY:x');
    expect(days(text, [2026, 1, 1], [2026, 5, 30])).toEqual(['01-31', '03-31']);
  });

  it('applies exclusions, moved and cancelled occurrences', () => {
    const text = cal(
      'UID:1\nDTSTART;TZID=Asia/Shanghai:20261201T100000\nRRULE:FREQ=DAILY;COUNT=5\nEXDATE;TZID=Asia/Shanghai:20261202T100000\nSUMMARY:站会',
      'UID:1\nRECURRENCE-ID;TZID=Asia/Shanghai:20261203T100000\nDTSTART;TZID=Asia/Shanghai:20261210T100000\nSUMMARY:改期',
      'UID:1\nRECURRENCE-ID;TZID=Asia/Shanghai:20261204T100000\nDTSTART;TZID=Asia/Shanghai:20261204T100000\nSTATUS:CANCELLED\nSUMMARY:取消',
    );
    const list = range(text, [2026, 11, 30], [2026, 12, 12]);
    expect(list.filter((x) => x.title === '站会')).toHaveLength(2);
    expect(list.filter((x) => x.title === '改期')).toHaveLength(1);
    expect(list).toHaveLength(3);
  });

  it('handles hostile and broken lines without hanging', () => {
    const text = cal(
      `UID:1\nDTSTART;VALUE=DATE:20261216\n-;-=${',;-='.repeat(20_000)}\nX;A="open:1\nnothing\nSUMMARY;X="a;b:c";Y=d,e:正常: 内容`,
    );
    expect(range(text, [2026, 12, 1], [2026, 12, 31])).toEqual([
      { title: '正常: 内容', day: '2026-12-16' },
    ]);
  });

  it('rejects other files and unsafe addresses', () => {
    expect(() => parseIcs('<html>sign in</html>')).toThrow();
    expect(calendarUrl('webcal://example.org/a.ics?token=1')).toBe(
      'https://example.org/a.ics?token=1',
    );
    expect(calendarUrl('http://example.org/a.ics')).toBeNull();
    expect(calendarUrl('javascript:alert(1)')).toBeNull();
  });
});
