import { expect, it } from 'vitest';
import { portableBackup } from './backup';
import { earnedToday, payConfig, workdaysInMonth } from './pay';

const cfg = { start: '09:00', end: '18:00', payday: 15, workdays: [1, 2, 3, 4, 5] };
const now = new Date(2026, 11, 25, 13, 30);

it('spreads monthly pay over the workdays of this month', () => {
  expect(workdaysInMonth(cfg.workdays, now)).toBe(23);
  expect(earnedToday(23_000, cfg, 0.5, now)).toBe(500);
  expect(earnedToday(23_000, { ...cfg, workdays: [] }, 0.5, now)).toBe(0);
});

it('rejects impossible pay and keeps the hidden choice', () => {
  for (const monthly of [-1, NaN, Infinity, '1']) expect(payConfig.read({ monthly })).toBeNull();
  expect(payConfig.read({ monthly: 1, symbol: ' HK$ ', hidden: true })).toEqual({
    monthly: 1,
    symbol: 'HK$',
    hidden: true,
  });
});

it('is left out of plain backups and sync', () => {
  expect(payConfig.sync).toBeUndefined();
  const backup = portableBackup({
    'lifetab:data': { state: { widgetData: { offwork: { shared: { monthly: 1 } }, habit: {} } } },
  }) as Record<string, { state: { widgetData: object } }>;
  expect(backup['lifetab:data']!.state.widgetData).toEqual({ habit: {} });
});
