import { useRef, useState } from 'react';
import { Check, Flame, Sprout, Trash2 } from 'lucide-react';
import { Button, IconButton, TextInput } from '@/components/ui/controls';
import { t as common } from '@/i18n';
import { fmtMonthDay } from '@/lib/date';
import { parseYmd, ymd } from '@/lib/day';
import { useNow } from '@/lib/hooks';
import { cn, uid } from '@/lib/utils';
import { useUI } from '@/store/ui';
import type { PanelProps } from '../define';
import { useWidgetConfig } from '../useWidgetConfig';
import {
  COLORS,
  habitConfig,
  MAX_HABITS,
  MAX_NAME,
  recentDays,
  streak,
  toggleDay,
  type Habit,
} from './data';
import { t } from './messages';

export default function HabitPanel({ id }: PanelProps) {
  const field = useRef<HTMLInputElement>(null);
  const now = useNow(60_000);
  const [config, set] = useWidgetConfig(habitConfig, id);
  const [draft, setDraft] = useState('');
  const full = config.items.length >= MAX_HABITS;
  const today = ymd(now);
  const days = recentDays(now, 35);

  function add(e: React.FormEvent) {
    e.preventDefault();
    const name = draft.trim();
    if (!name || full) return;
    set((c) => ({ items: [...c.items, { id: uid('h'), name, days: [] }] }));
    setDraft('');
    field.current?.focus();
  }
  function rename(habit: Habit, value: string) {
    const name = value.trim();
    if (!name || name === habit.name) return;
    set((c) => ({ items: c.items.map((h) => (h.id === habit.id ? { ...h, name } : h)) }));
  }
  function remove(habit: Habit, index: number) {
    set((c) => ({ items: c.items.filter((h) => h.id !== habit.id) }));
    useUI.getState().toast(t('removed', { name: habit.name }), {
      label: common('common.undo'),
      run: () =>
        set((c) =>
          c.items.some((h) => h.id === habit.id) || c.items.length >= MAX_HABITS
            ? c
            : { items: c.items.toSpliced(index, 0, habit) },
        ),
    });
  }

  return (
    <div className="scroll-thin flex min-h-0 flex-col gap-4 overflow-y-auto px-6 pb-6 pt-1">
      <form onSubmit={add} className="flex gap-2">
        <TextInput
          ref={field}
          data-autofocus
          className="flex-1"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={MAX_NAME}
          disabled={full}
          placeholder={full ? t('limit', { n: MAX_HABITS }) : t('placeholder')}
          aria-label={t('rename')}
        />
        <Button type="submit" variant="primary" className="h-10" disabled={full || !draft.trim()}>
          {common('common.add')}
        </Button>
      </form>

      {!config.items.length && (
        <div className="flex flex-col items-center gap-2 py-8 text-[13px] text-muted">
          <Sprout size={34} strokeWidth={1.5} aria-hidden />
          {t('emptyPanel')}
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(['sample1', 'sample2', 'sample3', 'sample4'] as const).map((key) => (
              <button
                key={key}
                className="rounded-full bg-accent-soft px-3 py-1.5 text-xs font-medium text-accent hover:bg-hover"
                onClick={() => {
                  setDraft(t(key));
                  field.current?.focus();
                }}
              >
                {t(key)}
              </button>
            ))}
          </div>
        </div>
      )}

      <ul className="flex flex-col gap-3">
        {config.items.map((h, i) => {
          const color = COLORS[i % COLORS.length]!;
          const on = h.days.includes(today);
          const done = new Set(h.days);
          return (
            <li
              key={h.id}
              className="rounded-[16px] bg-card p-3.5 shadow-[inset_0_0_0_0.5px_var(--panel-line)]"
            >
              <div className="flex items-center gap-2.5">
                <button
                  aria-pressed={on}
                  aria-label={t('check', { name: h.name })}
                  onClick={() => set((c) => toggleDay(c, h.id, today))}
                  className={cn(
                    'grid size-8 shrink-0 place-items-center rounded-full transition active:scale-90',
                    on ? 'text-white' : 'bg-field text-faint hover:text-fg',
                  )}
                  style={on ? { background: color } : undefined}
                >
                  <Check size={17} strokeWidth={2.8} aria-hidden />
                </button>
                <input
                  defaultValue={h.name}
                  key={h.name}
                  maxLength={MAX_NAME}
                  aria-label={t('rename')}
                  onBlur={(e) => {
                    rename(h, e.target.value);
                    if (!e.target.value.trim()) e.target.value = h.name;
                  }}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) {
                      e.stopPropagation();
                      return;
                    }
                    if (e.key === 'Escape') {
                      e.stopPropagation();
                      e.currentTarget.value = h.name;
                      e.currentTarget.blur();
                    }
                    if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                  className="h-8 min-w-0 flex-1 rounded-lg bg-transparent px-1.5 text-[14.5px] font-medium outline-none hover:bg-field focus:bg-field"
                />
                <span className="flex shrink-0 items-center gap-1 text-[12px] text-muted tabular-nums">
                  <Flame size={13} aria-hidden />
                  {t('streak', { n: streak(h.days, now) })}
                </span>
                <IconButton label={t('remove', { name: h.name })} onClick={() => remove(h, i)}>
                  <Trash2 size={15} />
                </IconButton>
              </div>
              <div className="mt-3 grid grid-cols-[repeat(35,minmax(0,1fr))] gap-[3px] max-sm:grid-cols-7 max-sm:gap-1">
                {days.map((d) => (
                  <button
                    key={d}
                    aria-pressed={done.has(d)}
                    aria-label={t('day', { date: fmtMonthDay(parseYmd(d)), name: h.name })}
                    title={fmtMonthDay(parseYmd(d))}
                    onClick={() => set((c) => toggleDay(c, h.id, d))}
                    className={cn(
                      'aspect-square max-sm:aspect-auto max-sm:h-6 rounded-[4px] transition hover:brightness-110',
                      !done.has(d) && 'bg-field hover:bg-hover',
                      d === today && 'ring-1 ring-accent ring-offset-1 ring-offset-panel-solid',
                    )}
                    style={done.has(d) ? { background: color } : undefined}
                  />
                ))}
              </div>
              <p className="mt-2 text-[11.5px] text-faint">{t('total', { n: h.days.length })}</p>
            </li>
          );
        })}
      </ul>
      {config.items.length > 0 && <p className="text-[11.5px] text-faint">{t('hint')}</p>}
    </div>
  );
}
