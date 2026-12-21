/** 「今日」里的打卡区：汇总桌面上所有习惯卡片，没有习惯时不显示 */
import { Check, Flame } from 'lucide-react';
import { ymd } from '@/lib/day';
import { useNow } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { useDesktop } from '@/store/desktop';
import { useWidgetConfig } from '../useWidgetConfig';
import { COLORS, habitConfig, streak, toggleDay } from './data';
import { t } from './messages';

export default function HabitsToday() {
  const groups = useDesktop((s) => s.groups);
  const cards = groups.flatMap((g) =>
    g.items.flatMap((x) => (x.type === 'widget' && x.kind === 'habit' ? [x.id] : [])),
  );
  if (!cards.length) return null;
  return (
    <section aria-label={t('name')} className="mt-4 hidden has-[button]:block">
      <h3 className="mb-1.5 px-1 text-[13px] font-semibold">{t('name')}</h3>
      <div className="flex flex-wrap gap-2">
        {cards.map((id) => (
          <CardHabits key={id} id={id} />
        ))}
      </div>
    </section>
  );
}

function CardHabits({ id }: { id: string }) {
  const now = useNow(60_000);
  const [config, set] = useWidgetConfig(habitConfig, id);
  const today = ymd(now);
  return config.items.map((h, i) => {
    const on = h.days.includes(today);
    const n = streak(h.days, now);
    return (
      <button
        key={h.id}
        aria-pressed={on}
        aria-label={t('check', { name: h.name })}
        onClick={() => set((c) => toggleDay(c, h.id, today))}
        className={cn(
          'flex h-9 max-w-full items-center gap-2 rounded-full pl-1.5 pr-3 text-[13px] transition-colors',
          on ? 'bg-field text-muted' : 'bg-card shadow-[inset_0_0_0_1px_var(--panel-line)]',
        )}
      >
        <span
          className={cn(
            'grid size-6 shrink-0 place-items-center rounded-full',
            on ? 'text-white' : 'border-[1.5px] border-faint',
          )}
          style={on ? { background: COLORS[i % COLORS.length] } : undefined}
        >
          {on && <Check size={13} strokeWidth={3} aria-hidden />}
        </span>
        <span className="truncate">{h.name}</span>
        {n > 1 && (
          <span className="flex shrink-0 items-center gap-0.5 text-[11.5px] font-semibold tabular-nums text-muted">
            <Flame size={11} aria-hidden />
            {n}
          </span>
        )}
      </button>
    );
  });
}
