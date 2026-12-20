import { useLunarReady, useNow } from '@/lib/hooks';
import { useState } from 'react';
import { Pencil, Pin, Plus, Search, Trash2 } from 'lucide-react';
import { Button, ColorDots, Segmented, Switch, TextInput } from '@/components/ui/controls';
import { Modal } from '@/components/ui/Modal';
import { GROUP_ICON_NAMES } from '@/components/shell/groupIcons';
import { GroupIcon } from '@/components/shell/Sidebar';
import {
  calendarDate,
  fmtDate,
  lunarLib,
  orderedCountdowns,
  pad,
  parseYmd,
  ymd,
  type CountdownEvent,
} from '@/lib/date';
import { cn, uid } from '@/lib/utils';
import { DatePicker } from '@/components/ui/DatePicker';
import { countdownsFor, useData } from '@/store/data';
import { deleteCountdown, toggleCountdownPin } from '@/store/widgetActions';
import { useDesktop } from '@/store/desktop';
import { useUI } from '@/store/ui';
import { t } from '@/i18n';

/* ───────────── 分组 ───────────── */

export function GroupEditor({ groupId }: { groupId?: string }) {
  const close = useUI((s) => s.closeModal);
  const group = useDesktop((s) => s.groups.find((g) => g.id === groupId));
  const [name, setName] = useState(group?.name ?? '');
  const [icon, setIcon] = useState(group?.icon ?? 'Star');

  const save = () => {
    const n = name.trim() || t('group.newName');
    if (group) useDesktop.getState().updateGroup(group.id, { name: n, icon });
    else useDesktop.getState().addGroup(n, icon);
    close();
  };

  return (
    <Modal onClose={close} title={t(group ? 'group.edit' : 'group.new')} width={440}>
      <div className="px-6 pb-2">
        <TextInput
          value={name}
          maxLength={8}
          placeholder={t('group.placeholder')}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && save()}
        />
        <div className="mt-4 grid grid-cols-8 gap-1.5">
          {GROUP_ICON_NAMES.map((n) => (
            <button
              key={n}
              onClick={() => setIcon(n)}
              className={cn(
                'flex aspect-square items-center justify-center rounded-[10px] text-fg transition-colors',
                icon === n ? 'bg-accent text-white' : 'bg-field hover:bg-hover',
              )}
              aria-label={n}
            >
              <GroupIcon name={n} size={18} />
            </button>
          ))}
        </div>
      </div>
      <div className="flex justify-end gap-2 px-6 pb-5 pt-4">
        <Button variant="ghost" onClick={close}>
          {t('common.cancel')}
        </Button>
        <Button variant="primary" onClick={save}>
          {t(group ? 'common.save' : 'common.create')}
        </Button>
      </div>
    </Modal>
  );
}

/* ───────────── 倒数日 ───────────── */

const CD_COLORS = [
  '#ff5a5f',
  '#ff8a3d',
  '#ffb547',
  '#2ec5a0',
  '#35b6ff',
  '#5b8cff',
  '#a56bff',
  '#ff6fa8',
];

function newCountdown(): CountdownEvent {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  return {
    id: '',
    title: '',
    date: ymd(date),
    calendar: 'solar',
    repeat: 'none',
    color: CD_COLORS[5]!,
  };
}

export function CountdownManager({
  id,
  fromCalendar,
  eventId,
}: {
  id: string;
  fromCalendar?: string;
  eventId?: string;
}) {
  const close = () =>
    fromCalendar
      ? useUI.getState().openModal({ type: 'calendar', date: fromCalendar, cardId: id })
      : useUI.getState().closeModal();
  const list = useData((s) => countdownsFor(s, id));
  const update = useData((s) => s.updateCountdowns);
  const [editing, setEditing] = useState<CountdownEvent | null>(() =>
    fromCalendar
      ? eventId === undefined
        ? { ...newCountdown(), date: fromCalendar }
        : (list.find((e) => e.id === eventId) ?? null)
      : list.length
        ? null
        : newCountdown(),
  );
  const lunar = list.some((e) => e.calendar === 'lunar');
  const ready = useLunarReady(lunar);
  const now = useNow(60000);
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'past'>('all');
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const all =
    editing || (lunar && !ready)
      ? []
      : orderedCountdowns(list, now).filter(({ ev }) => ev.title.toLowerCase().includes(needle));
  const groups = {
    all,
    upcoming: all.filter((e) => e.days >= 0),
    past: all.filter((e) => e.days < 0),
  };
  const sorted = groups[filter];

  return (
    <Modal
      onClose={close}
      title={t(!editing ? 'countdown.title' : editing.id ? 'countdown.edit' : 'countdown.add')}
      subtitle={!editing && t('countdown.subtitle')}
      width={510}
      headerExtra={
        !editing && (
          <Button
            size="sm"
            variant="primary"
            className="mr-2"
            onClick={() => setEditing(newCountdown())}
          >
            <Plus size={14} /> {t('common.new')}
          </Button>
        )
      }
    >
      {editing ? (
        <CountdownForm
          value={editing}
          onCancel={() => (list.length && !fromCalendar ? setEditing(null) : close())}
          onSave={(ev) => {
            update(id, (events) =>
              ev.id
                ? events.map((c) => (c.id === ev.id ? { ...ev, pinned: c.pinned } : c))
                : [...events, { ...ev, id: uid('cd') }],
            );
            if (fromCalendar) close();
            else {
              setFilter('all');
              setQuery('');
              setEditing(null);
            }
          }}
        />
      ) : (
        <div className="flex min-h-0 flex-col gap-3 px-5 pb-5 max-sm:px-3">
          {(list.length >= 5 || query) && (
            <TextInput
              type="search"
              className="shrink-0"
              leading={<Search size={15} />}
              placeholder={t('countdown.search')}
              aria-label={t('countdown.search')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          )}
          {!!list.length && (
            <div className="flex shrink-0 gap-1 rounded-xl bg-field p-1">
              {(['all', 'upcoming', 'past'] as const).map((key) => (
                <button
                  key={key}
                  aria-label={t(`countdown.${key}`)}
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                  className="flex flex-1 items-center justify-center gap-1 rounded-[9px] py-1.5 text-[13px] font-medium text-muted hover:text-fg aria-pressed:bg-card aria-pressed:text-accent aria-pressed:shadow-sm"
                >
                  {t(`countdown.${key}`)}{' '}
                  <span className="text-[11px] opacity-75 tabular-nums">{groups[key].length}</span>
                </button>
              ))}
            </div>
          )}
          <ul
            key={filter + query}
            className="scroll-thin min-h-0 divide-y divide-line overflow-y-auto overscroll-contain rounded-2xl bg-card px-2"
          >
            {(!lunar || ready) &&
              sorted.map(({ ev, days: d, date }) => {
                return (
                  <li
                    key={ev.id}
                    className="flex items-center gap-2 rounded-[12px] px-1 py-2.5 transition-colors hover:bg-hover max-sm:gap-1.5 max-sm:px-0"
                  >
                    <button
                      onClick={() => setEditing(ev)}
                      title={ev.title}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left max-sm:gap-2"
                    >
                      <span
                        className="flex h-12 min-w-14 shrink-0 px-1.5 flex-col items-center justify-center rounded-[12px] font-medium"
                        style={{
                          background: `color-mix(in srgb, ${ev.color} 14%,transparent)`,
                          color: `color-mix(in srgb, ${ev.color} 61%,var(--panel-fg))`,
                        }}
                      >
                        <span className="text-[18px] font-bold leading-none tabular-nums">
                          {Math.abs(d)}
                        </span>
                        <span className="mt-0.5 text-[10px] opacity-90">
                          {t(
                            d === 0
                              ? 'cal.today'
                              : d > 0
                                ? 'countdown.daysLater'
                                : 'countdown.daysAgo',
                          )}
                        </span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold">{ev.title}</span>
                        <span className="mt-1 block text-[12px] text-muted max-sm:text-[11px]">
                          {fmtDate(date)}
                          {ev.calendar === 'lunar' && t('countdown.lunarTag')}
                          {ev.repeat === 'yearly' && t('countdown.yearlyTag')}
                        </span>
                      </span>
                    </button>
                    <div className="flex shrink-0">
                      <IconBtn
                        label={t(ev.pinned ? 'countdown.unpin' : 'countdown.pin')}
                        onClick={() => toggleCountdownPin(id, ev.id)}
                      >
                        <Pin size={14} className={ev.pinned ? 'fill-current text-accent' : ''} />
                      </IconBtn>
                      <IconBtn label={t('common.edit')} onClick={() => setEditing(ev)}>
                        <Pencil size={14} />
                      </IconBtn>
                      <IconBtn
                        label={t('common.delete')}
                        danger
                        onClick={() => deleteCountdown(id, ev)}
                      >
                        <Trash2 size={14} />
                      </IconBtn>
                    </div>
                  </li>
                );
              })}
            {!sorted.length && (!lunar || ready) && (
              <li className="py-12 text-center text-[13px] text-muted">
                {t(
                  !list.length
                    ? 'countdown.empty'
                    : needle
                      ? 'countdown.noResults'
                      : filter === 'past'
                        ? 'countdown.noPast'
                        : 'countdown.noUpcoming',
                )}
              </li>
            )}
          </ul>
        </div>
      )}
    </Modal>
  );
}

function IconBtn({
  children,
  label,
  onClick,
  danger,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        'flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover',
        danger ? 'hover:text-[#ff453a]' : 'hover:text-fg',
      )}
    >
      {children}
    </button>
  );
}

function CountdownForm({
  value,
  onCancel,
  onSave,
}: {
  value: CountdownEvent;
  onCancel: () => void;
  onSave: (ev: CountdownEvent) => void;
}) {
  const [v, setV] = useState(value);
  const ready = useLunarReady(true);
  const title = v.title.trim();
  const [year, month, day] = v.date.split('-').map(Number) as [number, number, number];
  const selected = calendarDate(year, month, day, v.calendar);
  const pickSolar = (date: Date, calendar = v.calendar) => {
    if (calendar === 'solar') return setV({ ...v, calendar, date: ymd(date) });
    const lunar = lunarLib()?.Solar.fromDate(date).getLunar();
    if (!lunar) return;
    // 倒数日只保存常规农历月，闰月不能折回同名的常规月。
    if (lunar.getMonth() < 0) {
      useUI.getState().toast(t('countdown.leapHint'));
      return setV({ ...v, calendar: 'solar', date: ymd(date) });
    }
    setV({
      ...v,
      calendar,
      date: lunar.getYear() + '-' + pad(lunar.getMonth()) + '-' + pad(lunar.getDay()),
    });
  };
  return (
    <>
      <div className="scroll-thin flex min-h-0 flex-col gap-3 overflow-y-auto px-5 py-1 max-sm:gap-2 max-sm:px-3">
        <TextInput
          autoFocus
          className="shrink-0"
          placeholder={t('countdown.namePlaceholder')}
          value={v.title}
          onChange={(e) => setV({ ...v, title: e.target.value })}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Segmented
            value={v.calendar}
            onChange={(basis) => pickSolar(selected, basis)}
            options={[
              { value: 'solar', label: t('countdown.solar') },
              { value: 'lunar', label: t('countdown.lunar'), disabled: !ready },
            ]}
          />
          <label className="flex items-center gap-2">
            <span className="text-[13px]">{t('countdown.yearly')}</span>
            <Switch
              checked={v.repeat === 'yearly'}
              onChange={(x) => setV({ ...v, repeat: x ? 'yearly' : 'none' })}
            />
          </label>
        </div>
        <DateShortcuts selected={ymd(selected)} pick={(date) => pickSolar(parseYmd(date))} />
        <DatePicker
          dual
          onToday={() => pickSolar(new Date())}
          calendar={v.calendar}
          value={v.date}
          onChange={(date) => setV({ ...v, date })}
        />
        {v.calendar === 'lunar' && <p className="text-xs text-muted">{t('countdown.lunarHint')}</p>}
        <div className="px-1 py-1.5">
          <ColorDots
            value={v.color}
            colors={CD_COLORS}
            onChange={(color) => setV({ ...v, color })}
            custom={false}
          />
        </div>
      </div>
      <div className="flex shrink-0 justify-end gap-2 px-5 pb-5 pt-3">
        <Button variant="ghost" onClick={onCancel}>
          {t('common.back')}
        </Button>
        <Button
          variant="primary"
          disabled={!title || (v.calendar === 'lunar' && !ready)}
          onClick={() => onSave({ ...v, title })}
        >
          {t('common.save')}
        </Button>
      </div>
    </>
  );
}

function DateShortcuts({ selected, pick }: { selected: string; pick: (date: string) => void }) {
  const now = useNow(60000);
  const y = now.getFullYear(),
    m = now.getMonth(),
    d = now.getDate();
  const month = new Date(y, m + 1, Math.min(d, new Date(y, m + 2, 0).getDate()));
  const choices = [
    ['world.tomorrow', new Date(y, m, d + 1)],
    ['countdown.week', new Date(y, m, d + 7)],
    ['countdown.monthAhead', month],
    ['countdown.hundred', new Date(y, m, d + 100)],
  ] as const;
  return (
    <div className="flex shrink-0 flex-wrap gap-1.5">
      {choices.map(([label, date]) => (
        <button
          key={label}
          aria-pressed={selected === ymd(date)}
          onClick={() => pick(ymd(date))}
          title={fmtDate(date)}
          className="rounded-full bg-field px-3 py-1.5 text-xs font-medium text-muted hover:bg-hover aria-pressed:bg-accent-soft aria-pressed:text-accent max-sm:px-2"
        >
          {t(label)}
        </button>
      ))}
    </div>
  );
}
