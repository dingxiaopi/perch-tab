import {
  useCalendarEvents,
  type CalendarEvent,
  type CalendarCard,
} from '@/widgets/useCalendarEvents';
import { useNow } from '@/lib/hooks';
import { useSubscribedEvents, type SubscribedEvent } from '@/store/calendars';
import { useMemo, useState, useRef } from 'react';
import { AnimatePresence, m as motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Check, Plus, X } from 'lucide-react';
import { useDesktop } from '@/store/desktop';
import { useData, type Todo } from '@/store/data';
import { sortedTodos } from '@/store/widgetActions';
import { IconButton } from '@/components/ui/controls';
import { Modal } from '@/components/ui/Modal';
import {
  fmtDate,
  parseYmd,
  fmtWeekday,
  lunarInfo,
  lunarLib,
  monthMatrix,
  solarFestival,
  weekdayHeads,
  ymd,
} from '@/lib/date';
import { cn } from '@/lib/utils';
import { useSettings } from '@/store/settings';
import { useUI } from '@/store/ui';
import { t, getLang, locale } from '@/i18n';

export function CalendarModal({
  almanac = false,
  date,
  cardId,
}: {
  almanac?: boolean;
  date?: string;
  cardId?: string;
}) {
  const close = useUI((s) => s.closeModal);
  const lunarOn = useSettings((s) => s.clockLunar) || almanac;
  const monday = useSettings((s) => s.weekStartsMonday);
  const today = useNow(60000);
  const [selected, setSelected] = useState(() => (date ? parseYmd(date) : today));
  const cursor = { y: selected.getFullYear(), m: selected.getMonth() };
  const lastWheel = useRef(0);
  const todos = useData((s) => s.todos);
  const pending = useMemo(
    () => new Set(todos.filter((x) => x.due && !x.done).map((x) => x.due)),
    [todos],
  );
  const [dir, setDir] = useState(0);

  const days = useMemo(() => monthMatrix(cursor.y, cursor.m, monday), [cursor.y, cursor.m, monday]);
  const { cards, eventsByDay } = useCalendarEvents(days, !almanac, lunarOn);
  const subscribed = useSubscribedEvents(days, !almanac);
  const heads = weekdayHeads(monday);
  const info = lunarInfo(selected);
  const lunar = almanac
    ? lunarLib()
        ?.Solar.fromYmd(selected.getFullYear(), selected.getMonth() + 1, selected.getDate())
        .getLunar()
    : undefined;
  const selFest = solarFestival(selected);

  const shift = (delta: number) => {
    setDir(Math.sign(delta));
    const last = new Date(cursor.y, cursor.m + delta + 1, 0).getDate();
    setSelected(new Date(cursor.y, cursor.m + delta, Math.min(selected.getDate(), last)));
  };
  const goToday = () => {
    setDir(0);
    setSelected(today);
  };

  return (
    <Modal
      onClose={close}
      ariaLabel={t('cal.label')}
      width={910}
      className="overflow-y-auto! md:flex-row!"
    >
      <div className="flex min-w-0 shrink-0 flex-col bg-card p-3 md:flex-1 md:p-6">
        <div className="mb-4 flex flex-wrap items-center gap-1">
          <div
            className={cn(
              'flex items-center gap-1 rounded-xl bg-soft p-0.5 font-semibold tabular-nums text-lg max-sm:text-sm',
              getLang() === 'en' && 'flex-row-reverse',
            )}
          >
            <select
              aria-label={t('cal.year')}
              value={cursor.y}
              onChange={(e) => shift((Number(e.target.value) - cursor.y) * 12)}
              className="h-8 rounded-[10px] px-2 hover:bg-hover max-sm:px-1"
            >
              {Array.from({ length: 201 }, (_, i) => cursor.y - 100 + i).map((y) => (
                <option value={y} key={y}>
                  {y}
                  {getLang() === 'zh' ? ' 年' : ''}
                </option>
              ))}
            </select>
            <span className="h-4 w-px bg-line" />
            <select
              aria-label={t('cal.month')}
              value={cursor.m}
              onChange={(e) => shift(Number(e.target.value) - cursor.m)}
              className="h-8 rounded-[10px] px-2 hover:bg-hover max-sm:px-1"
            >
              {Array.from({ length: 12 }, (_, m) => (
                <option key={m} value={m}>
                  {getLang() === 'zh'
                    ? m + 1 + ' 月'
                    : new Date(2000, m, 1).toLocaleDateString(locale(), { month: 'short' })}
                </option>
              ))}
            </select>
          </div>
          <div className="ml-auto flex items-center gap-1 max-sm:gap-0">
            <button
              data-autofocus
              onClick={goToday}
              className="h-8 rounded-[10px] bg-accent-soft px-3 max-sm:px-2 text-[13px] font-medium text-accent hover:bg-hover"
            >
              {t('cal.today')}
            </button>
            <button
              onClick={() => shift(-1)}
              aria-label={t('cal.prev')}
              className="flex size-8 items-center justify-center rounded-lg hover:bg-hover"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              onClick={() => shift(1)}
              aria-label={t('cal.next')}
              className="flex size-8 items-center justify-center rounded-lg hover:bg-hover"
            >
              <ChevronRight size={18} />
            </button>
            <IconButton label={t('common.close')} onClick={close}>
              <X size={17} />
            </IconButton>
          </div>
        </div>
        <div className="mb-1 grid grid-cols-7 rounded-[10px] bg-soft py-1.5 text-center text-[12px] font-medium text-muted">
          {heads.map((w, i) => (
            <div key={i} className={cn(w.weekend && 'text-[#ff453a]/80')}>
              {w.label}
            </div>
          ))}
        </div>
        <div className="relative flex-1 overflow-hidden">
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.div
              key={`${cursor.y}-${cursor.m}`}
              custom={dir}
              initial={{ opacity: 0, x: dir * 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: dir * -40 }}
              transition={{ type: 'spring', stiffness: 500, damping: 40 }}
              className="grid grid-cols-7 grid-rows-6 gap-1"
              onWheel={(e) => {
                if (
                  window.innerWidth < 768 ||
                  Math.abs(e.deltaY) <= 30 ||
                  Date.now() - lastWheel.current < 360
                )
                  return;
                lastWheel.current = Date.now();
                shift(e.deltaY > 0 ? 1 : -1);
              }}
            >
              {days.map((d) => {
                const li = lunarInfo(d);
                const fest = lunarOn ? '' : solarFestival(d);
                const inMonth = d.getMonth() === cursor.m;
                const isToday = ymd(d) === ymd(today);
                const isSel = ymd(d) === ymd(selected);
                const weekend = d.getDay() === 0 || d.getDay() === 6;
                const special = lunarOn ? li.festivals.length > 0 || !!li.jieqi : !!fest;
                return (
                  <button
                    key={ymd(d)}
                    aria-label={fmtDate(d)}
                    aria-pressed={isSel}
                    data-date={ymd(d)}
                    onClick={() => {
                      setDir(d < selected ? -1 : 1);
                      setSelected(d);
                    }}
                    className={cn(
                      'relative flex h-[48px] md:h-[clamp(56px,calc((100vh-165px)/6),66px)] flex-col items-center justify-center rounded-[12px] transition-colors',
                      !inMonth && 'opacity-40',
                      isSel
                        ? isToday
                          ? 'bg-accent text-white shadow-[0_4px_10px_-4px_rgb(46_81_169/0.55)]'
                          : 'bg-accent-soft'
                        : 'hover:bg-hover',
                      !isSel && isToday && 'shadow-[inset_0_0_0_1.5px_var(--accent)]',
                    )}
                  >
                    <span className="absolute bottom-0.5 md:bottom-1 flex gap-0.5">
                      {!almanac && pending.has(ymd(d)) && (
                        <span
                          data-pending
                          className={cn(
                            'size-1 rounded-full md:size-1.5',
                            isToday && isSel ? 'bg-white' : 'bg-accent',
                          )}
                        />
                      )}
                      {subscribed.has(ymd(d)) && (
                        <span
                          data-subscribed
                          className="size-1 rounded-full md:size-1.5"
                          style={{ background: subscribed.get(ymd(d))![0]!.color }}
                        />
                      )}
                      {eventsByDay.has(ymd(d)) && (
                        <span
                          data-countdown
                          className="size-1 rounded-full bg-orange-400 md:size-1.5"
                        />
                      )}
                    </span>
                    {lunarOn && li.holiday && (
                      <span
                        className={cn(
                          'absolute right-1.5 top-1 text-[9.5px] font-semibold max-sm:top-0 max-sm:right-0',
                          isSel && isToday
                            ? 'text-white'
                            : li.holiday.work
                              ? 'text-muted'
                              : 'text-[#ff453a]',
                        )}
                      >
                        {t(li.holiday.work ? 'cal.work' : 'cal.off')}
                      </span>
                    )}
                    <span
                      className={cn(
                        'text-[17px] font-medium tabular-nums leading-none',
                        !(isSel && isToday) && weekend && 'text-[#ff453a]/90',
                      )}
                    >
                      {d.getDate()}
                    </span>
                    <span
                      className={cn(
                        'mt-1 max-w-full truncate px-0.5 text-[10.5px] leading-none',
                        isSel && isToday ? 'text-white/85' : special ? 'text-accent' : 'text-muted',
                      )}
                    >
                      {lunarOn ? li.short : fest}
                    </span>
                  </button>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <aside className="flex shrink-0 flex-col border-l border-line p-5 max-md:p-4 md:w-[298px] md:h-[min(550px,calc(100vh-32px))] md:overflow-y-auto scroll-thin">
        <div className="text-[13px] text-muted">{fmtWeekday(selected)}</div>
        <div className="max-md:hidden mt-1 text-[56px] text-accent font-semibold leading-none tracking-tight tabular-nums">
          {selected.getDate()}
        </div>
        <div className="mt-1 md:mt-3 text-[15px] font-medium">{fmtDate(selected)}</div>
        {lunarOn && info.monthDay && (
          <>
            <div className="mt-1 text-[13px]">{t('cal.lunar', { v: info.monthDay })}</div>
            <div className="mt-1 text-[12.5px] text-muted">
              {info.ganzhiYear}年【{info.zodiac}年】{info.ganzhiMonth}月 {info.ganzhiDay}日
            </div>
          </>
        )}
        {!lunarOn && selFest && (
          <div className="mt-3 flex">
            <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11.5px] text-accent">
              {selFest}
            </span>
          </div>
        )}
        {lunarOn && (info.festivals.length > 0 || info.jieqi || info.holiday) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {[...info.festivals, info.jieqi].filter(Boolean).map((f) => (
              <span
                key={f}
                className="rounded-full bg-accent-soft px-2 py-0.5 text-[11.5px] text-accent"
              >
                {f}
              </span>
            ))}
            {info.holiday && (
              <span className="rounded-full bg-[#ff453a]/10 px-2 py-0.5 text-[11.5px] text-[#ff453a]">
                {info.holiday.name}
                {t(info.holiday.work ? 'cal.workday' : 'cal.holiday')}
              </span>
            )}
          </div>
        )}
        {!almanac && <DaySubscribed events={subscribed.get(ymd(selected)) ?? []} />}
        {cards.length > 0 && (
          <DayEvents
            initial={cardId}
            cards={cards}
            day={ymd(selected)}
            events={eventsByDay.get(ymd(selected)) ?? []}
          />
        )}
        {!almanac && (
          <DayAgenda day={ymd(selected)} tasks={todos.filter((x) => x.due === ymd(selected))} />
        )}
        {lunarOn && (
          <div className="mt-4 space-y-3 rounded-2xl bg-card p-3">
            <YiJi label={t('cal.yi')} items={info.yi} tone="good" />
            <YiJi label={t('cal.ji')} items={info.ji} tone="bad" />
            {lunar && (
              <div className="space-y-1 border-t border-line pt-3 text-[12px] leading-relaxed text-muted">
                <p>
                  冲{lunar.getDayChongDesc()} · 煞{lunar.getDaySha()}
                </p>
                <p>
                  财神{lunar.getDayPositionCaiDesc()} · 喜神{lunar.getDayPositionXiDesc()}
                </p>
                <p>{lunar.getPengZuGan()}</p>
                <p>{lunar.getPengZuZhi()}</p>
              </div>
            )}
          </div>
        )}
      </aside>
    </Modal>
  );
}

function YiJi({ label, items, tone }: { label: string; items: string[]; tone: 'good' | 'bad' }) {
  return (
    <div className="flex items-start gap-2.5">
      <span
        className={cn(
          'flex size-6 shrink-0 items-center justify-center rounded-[7px] text-[13px] font-semibold',
          tone === 'good'
            ? 'bg-[#4d9771]/15 text-[#27835b] dark:text-[#92d8b3]'
            : 'bg-[#cc5540]/10 text-[#bf4735] dark:text-[#ff9784]',
        )}
      >
        {label}
      </span>
      <p className="flex flex-wrap gap-x-2 text-[12.5px] leading-6 text-fg/80">
        {items.length
          ? items.map((item, i) => (
              <span key={i} className="whitespace-nowrap">
                {item}
              </span>
            ))
          : '—'}
      </p>
    </div>
  );
}

function DaySubscribed({ events }: { events: SubscribedEvent[] }) {
  return (
    <section className="mt-4 border-t border-line pt-3" aria-label={t('ics.agenda')}>
      <div className="flex items-center">
        <h3 className="mr-auto text-[13px] font-semibold">{t('ics.agenda')}</h3>
        <button
          onClick={() => useUI.getState().openModal({ type: 'calendars' })}
          className="text-xs text-muted hover:text-accent"
        >
          {t('ics.title')}
        </button>
      </div>
      <ul>
        {events.map((e, i) => (
          <li key={i} className="flex items-baseline gap-2 py-1 text-[13px]" title={e.calendar}>
            <i className="size-2 shrink-0 rounded-full" style={{ background: e.color }} />
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{e.title}</span>
            <span className="shrink-0 text-[11.5px] text-muted tabular-nums">
              {e.time ?? t('ics.allDay')}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function DayAgenda({ day, tasks }: { day: string; tasks: Todo[] }) {
  const [text, setText] = useState('');
  function add() {
    if (!text.trim()) return;
    useData.getState().addTodo(text.trim(), day);
    setText('');
  }
  return (
    <section className="mt-4 border-t border-line pt-3">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-[13px] font-semibold">{t('cal.tasks')}</h3>
        <span className="text-xs text-muted tabular-nums">
          {tasks.filter((x) => x.done).length} / {tasks.length}
        </span>
      </div>
      <div className="flex h-9 items-center gap-1 rounded-[10px] bg-card pl-3 pr-1 ring-1 ring-inset ring-line focus-within:ring-accent">
        <input
          className="min-w-0 flex-1 text-[13px] outline-none"
          placeholder={t('cal.addTask')}
          aria-label={t('cal.addTask')}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) add();
          }}
        />
        <button
          disabled={!text.trim()}
          aria-label={t('common.add')}
          className="grid size-7 place-items-center rounded-lg bg-accent-soft text-accent disabled:bg-transparent disabled:text-muted"
          onClick={add}
        >
          <Plus size={15} />
        </button>
      </div>
      <ul className="mt-1">
        {sortedTodos(tasks).map((todo) => (
          <li key={todo.id} className="flex items-start gap-2 py-1.5">
            <button
              className={cn(
                'mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border',
                todo.done
                  ? 'border-emerald-500 bg-emerald-500 text-white'
                  : 'border-faint hover:border-accent',
              )}
              aria-label={t(todo.done ? 'todo.markUndone' : 'todo.markDone')}
              onClick={() => useData.getState().toggleTodo(todo.id)}
            >
              {todo.done && <Check size={11} />}
            </button>
            <button
              className={cn(
                'min-w-0 text-left text-[13px] [overflow-wrap:anywhere] hover:text-accent',
                todo.done && 'text-muted line-through',
              )}
              onClick={() =>
                useUI.getState().openModal({ type: 'widget', kind: 'todo', id: todo.id })
              }
            >
              {todo.text}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function DayEvents({
  cards,
  day,
  events,
  initial,
}: {
  initial?: string;
  cards: CalendarCard[];
  day: string;
  events: CalendarEvent[];
}) {
  const active = useDesktop((s) => s.activeGroupId);
  const items = useDesktop((s) => s.groups.find((g) => g.id === active)?.items);
  const [target, setTarget] = useState(
    () => initial ?? cards.find((card) => items?.some((item) => item.id === card.id))?.id,
  );
  const cardId = cards.find((card) => card.id === target)?.id ?? cards[0]!.id;
  const open = (id: string, eventId?: string) =>
    useUI.getState().openModal({ type: 'countdowns', id, eventId, fromCalendar: day });
  return (
    <section className="mt-4 border-t border-line pt-3">
      <div className="flex items-center gap-2">
        <h3 className="mr-auto shrink-0 text-[13px] font-semibold">{t('cal.events')}</h3>
        {cards.length > 1 && (
          <select
            className="min-w-0 max-w-36 truncate rounded-lg bg-field px-2 py-1 text-xs"
            aria-label={t('cal.pickWidget')}
            value={cardId}
            onChange={(e) => setTarget(e.target.value)}
          >
            {cards.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        )}
        <button
          onClick={() => open(cardId)}
          aria-label={t('cal.addEvent')}
          title={t('cal.addEvent')}
          className="grid size-7 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent hover:bg-hover"
        >
          <Plus size={15} />
        </button>
      </div>
      {events.map(({ card, event }) => (
        <button
          key={JSON.stringify([card.id, event.id])}
          className="mt-1 flex w-full items-center gap-2 rounded-lg py-1 text-left hover:bg-hover"
          onClick={() => open(card.id, event.id)}
        >
          <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: event.color }} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px]">{event.title}</span>
            {cards.length > 1 && (
              <span className="block truncate text-[11px] text-muted">{card.label}</span>
            )}
          </span>
          {event.repeat === 'yearly' && (
            <span className="text-[11px] text-muted">{t('countdown.yearlyTag')}</span>
          )}
        </button>
      ))}
    </section>
  );
}
