import { Check, Flame } from 'lucide-react';
import { ymd } from '@/lib/day';
import { useNow } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import type { WidgetProps } from '../define';
import { WidgetEmpty, WidgetShell } from '../shell';
import { useWidgetConfig } from '../useWidgetConfig';
import { COLORS, habitConfig, recentDays, streak, toggleDay, type Habit } from './data';
import { t } from './messages';

const GLASS =
  'radial-gradient(ellipse at 100% 0%, #2f9a78cc, transparent 70%), linear-gradient(150deg, #14483fee, #0c2530f2)';

/** 每个示例习惯跳过的日子（距今天几天），让预览看起来像真实记录 */
const SKIPS = [[], [0, 3], [1, 5, 6], [0, 2, 4]];

function samples(today: Date): Habit[] {
  const days = recentDays(today, 14);
  return (['sample1', 'sample2', 'sample3', 'sample4'] as const).map((key, i) => ({
    id: key,
    name: t(key),
    days: days.filter((_, j) => !SKIPS[i]!.includes(days.length - 1 - j)),
  }));
}

export default function HabitCard({ id, cols, rows, preview }: WidgetProps) {
  const now = useNow(60_000);
  const [config, set] = useWidgetConfig(habitConfig, id);
  const items = preview ? samples(now) : config.items;
  const today = ymd(now);
  const week = recentDays(now, 7);
  const wide = cols >= 4;
  // 长卡片有足够高度时，每个习惯下面加一行最近七天
  const roomy = rows >= 4 && items.length <= 5;
  const done = items.filter((h) => h.days.includes(today)).length;

  if (!items.length)
    return (
      <WidgetEmpty glass={GLASS} icon={Check} tint="linear-gradient(145deg,#4fd8a2,#1b9a6c)">
        {t('empty')}
      </WidgetEmpty>
    );

  return (
    <WidgetShell glass={GLASS} className="flex flex-col px-3 py-2.5">
      <div className="flex items-baseline justify-between px-0.5 text-[11.5px]">
        <span className="font-semibold">{done === items.length ? t('allDone') : t('today')}</span>
        <span className="tabular-nums text-[var(--w-muted)]">
          {done}/{items.length}
        </span>
      </div>
      <ul
        className={cn(
          'mt-1 flex min-h-0 flex-1 flex-col',
          roomy ? 'gap-1 pt-1.5' : rows >= 4 ? 'justify-start gap-[15px] pt-2' : 'justify-evenly',
        )}
      >
        {items.slice(0, rows >= 4 ? 8 : 4).map((h, i) => {
          const on = h.days.includes(today);
          const color = COLORS[i % COLORS.length]!;
          const n = streak(h.days, now);
          return (
            <li
              key={h.id}
              className={cn(
                'flex min-w-0 items-center gap-2 text-[12.5px]',
                roomy &&
                  'max-h-[100px] flex-1 flex-wrap content-center gap-y-2 border-b border-[var(--w-line)] last:border-0',
              )}
            >
              <button
                data-no-drag
                aria-pressed={on}
                aria-label={t('check', { name: h.name })}
                onClick={() => set((c) => toggleDay(c, h.id, today))}
                className={cn(
                  'grid size-[20px] shrink-0 place-items-center rounded-full border-[1.5px] transition active:scale-90',
                  on ? 'border-transparent text-white' : 'border-[var(--w-faint)]',
                )}
                style={on ? { background: color } : undefined}
              >
                {on && <Check size={13} strokeWidth={3.2} aria-hidden />}
              </button>
              <span className={cn('min-w-0 flex-1 truncate', on && 'text-[var(--w-muted)]')}>
                {h.name}
              </span>
              {wide && (
                <span aria-hidden className="flex shrink-0 gap-1">
                  {week.map((d) => (
                    <span
                      key={d}
                      className="size-[11px] rounded-[3.5px] bg-[var(--w-field)]"
                      style={h.days.includes(d) ? { background: color } : undefined}
                    />
                  ))}
                </span>
              )}
              {n > 1 && (
                <span
                  title={t('streak', { n })}
                  className={cn(
                    'flex shrink-0 items-center gap-0.5 text-[11px] font-semibold tabular-nums',
                    wide && 'w-8 justify-end',
                  )}
                >
                  <Flame size={11} aria-hidden />
                  {n}
                </span>
              )}
              {wide && n <= 1 && <span className="w-8 shrink-0" />}
              {roomy && !wide && (
                <span aria-hidden className="flex w-full justify-between">
                  {week.map((d) => (
                    <span
                      key={d}
                      className="size-[14px] rounded-[4.5px] bg-[var(--w-field)]"
                      style={h.days.includes(d) ? { background: color } : undefined}
                    />
                  ))}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </WidgetShell>
  );
}
