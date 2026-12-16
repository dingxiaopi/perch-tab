import { useLunarReady } from '@/lib/hooks';
import { useMemo, useState } from 'react';
import { AnimatePresence, m as motion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import {
  fmtDate,
  fmtWeekday,
  fmtYearMonth,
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
import { t } from '@/i18n';

export function CalendarModal({ almanac = false }: { almanac?: boolean }) {
  const close = useUI((s) => s.closeModal);
  const lunarOn = useSettings((s) => s.clockLunar) || almanac;
  useLunarReady(lunarOn);
  const monday = useSettings((s) => s.weekStartsMonday);
  const today = new Date();
  const [cursor, setCursor] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const [selected, setSelected] = useState(today);
  const [dir, setDir] = useState(0);

  const days = useMemo(() => monthMatrix(cursor.y, cursor.m, monday), [cursor, monday]);
  const heads = weekdayHeads(monday);
  const info = lunarInfo(selected);
  const lunar = almanac
    ? lunarLib()
        ?.Solar.fromYmd(selected.getFullYear(), selected.getMonth() + 1, selected.getDate())
        .getLunar()
    : undefined;
  const selFest = solarFestival(selected);

  const shift = (delta: number) => {
    setDir(delta);
    setCursor((c) => {
      const d = new Date(c.y, c.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  };
  const goToday = () => {
    setDir(0);
    setCursor({ y: today.getFullYear(), m: today.getMonth() });
    setSelected(today);
  };

  return (
    <Modal
      onClose={close}
      ariaLabel={t('cal.label')}
      width={860}
      className="overflow-y-auto! md:flex-row!"
    >
      <div className="flex min-w-0 shrink-0 flex-col p-3 md:flex-1 md:p-6">
        <div className="mb-4 flex items-center gap-2">
          <h2 className="text-[22px] font-semibold tabular-nums tracking-tight">
            {fmtYearMonth(new Date(cursor.y, cursor.m, 1))}
          </h2>
          {lunarOn && lunarInfo(new Date(cursor.y, cursor.m, 15)).ganzhiYear && (
            <span className="ml-1 hidden text-[13px] text-muted sm:inline">
              {lunarInfo(new Date(cursor.y, cursor.m, 15)).ganzhiYear}年 ·{' '}
              {lunarInfo(new Date(cursor.y, cursor.m, 15)).zodiac}
            </span>
          )}
          <div className="ml-auto flex items-center gap-1">
            <button
              onClick={goToday}
              className="h-8 rounded-lg bg-field px-3 text-[13px] hover:bg-hover"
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
          </div>
        </div>
        <div className="grid grid-cols-7 pb-2 text-center text-[12px] font-medium text-muted">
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
                if (Math.abs(e.deltaY) > 30) shift(e.deltaY > 0 ? 1 : -1);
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
                    onClick={() => setSelected(d)}
                    className={cn(
                      'relative flex h-[58px] flex-col items-center justify-center rounded-[12px] transition-colors',
                      !inMonth && 'opacity-35',
                      isSel
                        ? isToday
                          ? 'bg-accent text-white'
                          : 'bg-accent-soft'
                        : 'hover:bg-hover',
                      !isSel && isToday && 'shadow-[inset_0_0_0_1.5px_var(--accent)]',
                    )}
                  >
                    {lunarOn && li.holiday && (
                      <span
                        className={cn(
                          'absolute right-1.5 top-1 text-[9.5px] font-semibold',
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

      <aside className="flex shrink-0 flex-col border-l border-line bg-soft p-5 md:w-[260px] md:max-h-[min(560px,calc(100vh-32px))] md:overflow-y-auto">
        <div className="text-[13px] text-muted">{fmtWeekday(selected)}</div>
        <div className="mt-1 text-[64px] font-semibold leading-none tracking-tight tabular-nums">
          {selected.getDate()}
        </div>
        <div className="mt-3 text-[15px] font-medium">{fmtDate(selected)}</div>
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
        {lunarOn && (
          <div className="mt-6 space-y-4">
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
