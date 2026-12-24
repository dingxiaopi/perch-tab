import { protect, reveal } from '@/lib/privateStorage';
/**
 * 日历订阅。来源列表存在 useData.calendars，日历内容缓存在 IndexedDB。
 * 订阅地址里通常带私人令牌，只保存在本机，不参与浏览器同步。
 */
import { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import { calendarUrl, expandIcs, parseIcs, type IcsEvent, type IcsOccurrence } from '@/lib/ics';
import { idbDelete, idbGet, idbSet } from '@/lib/idb';
import { allowSite, fetchSource } from '@/lib/siteAccess';
import { uid } from '@/lib/utils';
import { useData, type CalendarSource } from './data';

const REFRESH = 3600_000;
const MAX_BYTES = 8_000_000;
const COLORS = ['#4f7cff', '#2ec5a0', '#ff8a5c', '#a66bff', '#ff5c8a', '#e0a100'];
const cacheKey = (id: string) => 'ics:' + id;

interface CalendarCache {
  events: Record<string, IcsEvent[]>;
  failed: Record<string, boolean>;
}
export const useCalendarCache = create<CalendarCache>()(() => ({ events: {}, failed: {} }));

const setFailed = (id: string, failed: boolean) =>
  useCalendarCache.setState((s) => ({ failed: { ...s.failed, [id]: failed } }));

async function store(id: string, text: string) {
  const events = parseIcs(text);
  await idbSet(cacheKey(id), new Blob([protect(cacheKey(id), text)], { type: 'text/calendar' }));
  useCalendarCache.setState((s) => ({ events: { ...s.events, [id]: events } }));
  useData.setState((s) => ({
    calendars: s.calendars.map((x) => (x.id === id ? { ...x, updatedAt: Date.now() } : x)),
  }));
}

async function download(url: string): Promise<string> {
  const res = await fetchSource(url, AbortSignal.timeout(20_000));
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const text = await res.text();
  if (text.length > MAX_BYTES) throw new Error('calendar too large');
  return text;
}

export async function refreshCalendar(source: CalendarSource) {
  if (!source.url) return;
  try {
    await store(source.id, await download(source.url));
    setFailed(source.id, false);
  } catch (e) {
    // 保留上次成功的内容，只标记出来
    console.warn('[Perch] 日历更新失败', e);
    setFailed(source.id, true);
  }
}

const nextSource = (name: string, url?: string): CalendarSource => ({
  id: uid('cal'),
  name: name.trim().slice(0, 60),
  color: COLORS[useData.getState().calendars.length % COLORS.length]!,
  url,
});

const calendarName = (text: string) =>
  /^X-WR-CALNAME[^:\r\n]*:(.+)$/im.exec(text.replace(/\r?\n[ \t]/g, ''))?.[1]?.trim();

async function add(text: string, fallback: string, url?: string) {
  parseIcs(text); // 先确认是日历再写入
  const source = nextSource(calendarName(text) || fallback, url);
  useData.setState((s) => ({ calendars: [...s.calendars, source] }));
  await store(source.id, text);
}

export type AddResult = 'ok' | 'invalid' | 'exists' | 'denied' | 'failed';

/** 必须在点击事件里调用：扩展版需要为这个网站申请一次访问权限 */
export async function subscribeCalendar(input: string): Promise<AddResult> {
  const url = calendarUrl(input);
  if (!url) return 'invalid';
  if (useData.getState().calendars.some((x) => x.url === url)) return 'exists';
  try {
    const { hostname } = new URL(url);
    if (!(await allowSite(url))) return 'denied';
    await add(await download(url), hostname, url);
    return 'ok';
  } catch (e) {
    console.warn('[Perch] 添加日历失败', e);
    return 'failed';
  }
}

export async function importCalendar(file: File): Promise<AddResult> {
  try {
    if (file.size > MAX_BYTES) return 'failed';
    await add(await file.text(), file.name.replace(/\.ics$/i, ''));
    return 'ok';
  } catch {
    return 'failed';
  }
}

/** 返回撤销函数 */
export async function removeCalendar(source: CalendarSource) {
  const index = useData.getState().calendars.indexOf(source);
  const raw = await (await idbGet(cacheKey(source.id)))?.text();
  const text = raw && reveal(cacheKey(source.id), raw);
  useData.setState((s) => ({ calendars: s.calendars.filter((x) => x.id !== source.id) }));
  await idbDelete(cacheKey(source.id));
  return async () => {
    useData.setState((s) => ({
      calendars: s.calendars.some((x) => x.id === source.id)
        ? s.calendars
        : s.calendars.toSpliced(Math.max(0, index), 0, source),
    }));
    if (text) await store(source.id, text);
  };
}

const loading = new Set<string>();
async function load(source: CalendarSource) {
  if (loading.has(source.id)) return;
  loading.add(source.id);
  try {
    if (!useCalendarCache.getState().events[source.id]) {
      const raw = await (await idbGet(cacheKey(source.id)))?.text();
      const text = raw && reveal(cacheKey(source.id), raw);
      if (text)
        useCalendarCache.setState((s) => ({
          events: { ...s.events, [source.id]: parseIcs(text) },
        }));
      // 从备份恢复、或另存到别的浏览器时，只有来源没有内容
      else if (!source.url) setFailed(source.id, true);
    }
    const missing = !useCalendarCache.getState().events[source.id];
    if (source.url && (missing || Date.now() - (source.updatedAt ?? 0) > REFRESH))
      await refreshCalendar(source);
  } catch (e) {
    console.warn('[Perch] 读取日历失败', e);
    setFailed(source.id, true);
  } finally {
    loading.delete(source.id);
  }
}

export interface SubscribedEvent extends IcsOccurrence {
  color: string;
  calendar: string;
}

/** 日期 → 当天的订阅事件。首次使用时载入缓存，超过一小时在后台更新 */
export function useSubscribedEvents(days: Date[], enabled = true) {
  const sources = useData((s) => s.calendars);
  const events = useCalendarCache((s) => s.events);
  const ids = sources.map((x) => x.id).join();
  useEffect(() => {
    if (enabled) for (const source of useData.getState().calendars) void load(source);
  }, [ids, enabled]);
  return useMemo(() => {
    const byDay = new Map<string, SubscribedEvent[]>();
    if (!enabled || !days.length) return byDay;
    for (const { id, color, name } of sources)
      for (const e of expandIcs(events[id] ?? [], days[0]!, days[days.length - 1]!)) {
        const list = byDay.get(e.day) ?? [];
        list.push({ ...e, color, calendar: name });
        byDay.set(e.day, list);
      }
    for (const list of byDay.values())
      list.sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
    return byDay;
  }, [sources, events, days, enabled]);
}
