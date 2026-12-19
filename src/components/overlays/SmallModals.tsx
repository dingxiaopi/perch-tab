import { useLunarReady } from '@/lib/hooks';
import { useState } from 'react';
import { Pencil, Pin, Plus, Trash2 } from 'lucide-react';
import { Button, ColorDots, Segmented, Switch, TextInput } from '@/components/ui/controls';
import { Modal } from '@/components/ui/Modal';
import { GROUP_ICON_NAMES } from '@/components/shell/groupIcons';
import { GroupIcon } from '@/components/shell/Sidebar';
import { fmtDate, monthLength, orderedCountdowns, pad, ymd, type CountdownEvent } from '@/lib/date';
import { cn, uid } from '@/lib/utils';
import { DatePicker } from '@/components/ui/DatePicker';
import { countdownsFor, useData } from '@/store/data';
import { deleteCountdown } from '@/store/widgetActions';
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
  const sorted = editing ? [] : orderedCountdowns(list);

  return (
    <Modal
      onClose={close}
      title={t(!editing ? 'countdown.title' : editing.id ? 'countdown.edit' : 'countdown.add')}
      subtitle={!editing && t('countdown.subtitle')}
      width={480}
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
            else setEditing(null);
          }}
        />
      ) : (
        <ul className="scroll-thin flex-1 overflow-y-auto px-4 pb-5">
          {(!lunar || ready) &&
            sorted.map(({ ev, days: d, date }) => {
              return (
                <li
                  key={ev.id}
                  className="flex items-center gap-2 rounded-[14px] px-2 py-2.5 transition-colors hover:bg-hover"
                >
                  <span
                    className="flex h-12 min-w-12 shrink-0 px-1 flex-col items-center justify-center rounded-[12px] text-white"
                    style={{ background: ev.color }}
                  >
                    <span className="text-[15px] font-bold leading-none tabular-nums">
                      {Math.abs(d)}
                    </span>
                    <span className="mt-0.5 text-[10px] opacity-90">
                      {t(
                        d === 0 ? 'cal.today' : d > 0 ? 'countdown.daysLater' : 'countdown.daysAgo',
                      )}
                    </span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[14px] font-medium">
                      <span className="truncate">{ev.title}</span>
                      {ev.pinned && <Pin size={12} className="fill-current text-accent" />}
                    </div>
                    <div className="text-[12px] text-muted">
                      {fmtDate(date)}
                      {ev.calendar === 'lunar' && t('countdown.lunarTag')}
                      {ev.repeat === 'yearly' && t('countdown.yearlyTag')}
                    </div>
                  </div>
                  <div className="flex shrink-0">
                    <IconBtn
                      label={t(ev.pinned ? 'countdown.unpin' : 'countdown.pin')}
                      onClick={() =>
                        update(id, (events) =>
                          events.map((c) => ({ ...c, pinned: c.id === ev.id && !c.pinned })),
                        )
                      }
                    >
                      <Pin size={14} />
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
          {!sorted.length && (
            <p className="py-12 text-center text-[13px] text-muted">{t('countdown.empty')}</p>
          )}
        </ul>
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
  const changeCalendar = (calendar: CountdownEvent['calendar']) => {
    const [y, m, d] = v.date.split('-').map(Number) as [number, number, number];
    const day = Math.min(d, monthLength(y, m, calendar));
    setV({ ...v, calendar, date: `${y}-${pad(m)}-${pad(day)}` });
  };
  return (
    <>
      <div className="scroll-thin flex min-h-0 flex-col gap-3 overflow-y-auto px-5 py-1">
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
            onChange={changeCalendar}
            options={[
              { value: 'solar', label: t('countdown.solar') },
              { value: 'lunar', label: t('countdown.lunar') },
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
        <DatePicker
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
