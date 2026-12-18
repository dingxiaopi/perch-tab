import { useMemo } from 'react';
import { t } from '@/i18n';
import { nextOccurrence, ymd, type CountdownEvent } from '@/lib/date';
import { useLunarReady } from '@/lib/hooks';
import { useDesktop } from '@/store/desktop';
import { countdownsFor, useData } from '@/store/data';

export interface CalendarCard {
  id: string;
  label: string;
  events: CountdownEvent[];
}
export interface CalendarEvent {
  card: CalendarCard;
  event: CountdownEvent;
}

/** 日历只汇总仍在桌面上的卡片。按当前月视图的第一天查找本次重复日期，兼顾跨年和农历。 */
export function useCalendarEvents(days: Date[], enabled: boolean, lunarOn: boolean) {
  const groups = useDesktop((s) => s.groups);
  const countdowns = useData((s) => s.countdowns);
  const countdownsByWidget = useData((s) => s.countdownsByWidget);
  const cards = useMemo(
    () =>
      !enabled
        ? []
        : groups.flatMap((g) => {
            const widgets = g.items.filter(
              (item) => item.type === 'widget' && item.kind === 'countdown',
            );
            return widgets.map((item, i) => ({
              id: item.id,
              label:
                g.name +
                ' · ' +
                (item.name || t('countdown.title')) +
                (widgets.length > 1 ? ' ' + (i + 1) : ''),
              events: countdownsFor({ countdowns, countdownsByWidget }, item.id),
            }));
          }),
    [groups, countdowns, countdownsByWidget, enabled],
  );
  const ready = useLunarReady(
    lunarOn || cards.some((card) => card.events.some((e) => e.calendar === 'lunar')),
  );
  const eventsByDay = useMemo(() => {
    const result = new Map<string, CalendarEvent[]>();
    const start = days[0]!,
      end = days[days.length - 1]!;
    for (const card of cards)
      for (const event of card.events) {
        if (event.calendar === 'lunar' && !ready) continue;
        const occurrence = nextOccurrence(event, start);
        if (occurrence < start || occurrence > end) continue;
        const day = ymd(occurrence);
        const entries = result.get(day) ?? [];
        entries.push({ card, event });
        result.set(day, entries);
      }
    return result;
  }, [cards, days, ready]);

  return { cards, eventsByDay };
}
