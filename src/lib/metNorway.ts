import lookup from '@photostructure/tz-lookup';
import { getTimes } from 'suncalc';
import { useEffect, useMemo } from 'react';
import type { City } from '@/store/data';
import { useSettings } from '@/store/settings';
import { useFeed } from './feed';
import { readStale, useNow, writeCache } from './hooks';
import { weatherEndpoint } from './weatherApi';
import type { Forecast } from './weather';

interface Interval {
  summary?: { symbol_code?: string };
  details?: { precipitation_amount?: number };
}
interface Entry {
  time: string;
  data: {
    instant: { details: Record<string, number> };
    next_1_hours?: Interval;
    next_6_hours?: Interval;
  };
}
interface Point {
  at: number;
  temp: number;
  code: number;
  humidity: number;
  wind: number;
  direction?: number;
  pressure?: number;
  rain?: number;
  night?: boolean;
}
interface Model {
  points: Point[];
  expires: number;
}
const HOUR = 3600000;
const DAY = 24 * HOUR;
export const celsiusToUnit = (n: number, f: boolean) => (f ? n * 1.8 + 32 : n);
// Map MET symbol names to the WMO codes shared by the weather scenes and standby.
export function metCode(symbol: string, clouds = 0) {
  if (symbol.includes('thunder')) return 95;
  if (/snow|sleet/.test(symbol)) return symbol.startsWith('light') ? 71 : 73;
  if (symbol.includes('rain'))
    return symbol.startsWith('light') ? 61 : symbol.startsWith('heavy') ? 65 : 63;
  if (symbol.startsWith('fog')) return 45;
  if (symbol.startsWith('partlycloudy')) return 2;
  if (symbol.startsWith('cloudy')) return 3;
  if (symbol.startsWith('fair')) return 1;
  if (symbol.startsWith('clearsky')) return 0;
  return clouds > 80 ? 3 : clouds > 40 ? 2 : clouds > 10 ? 1 : 0;
}
export function parseMet(input: unknown): Point[] {
  const series = (input as { properties?: { timeseries?: Entry[] } })?.properties?.timeseries;
  if (!Array.isArray(series) || !series.length) throw new Error('Missing MET forecast');
  const points: Point[] = [];
  for (const { time, data } of series) {
    const at = Date.parse(time);
    const d = data.instant.details;
    const interval = data.next_1_hours ?? data.next_6_hours;
    const symbol = interval?.summary?.symbol_code ?? '';
    if (
      ![at, d.air_temperature, d.relative_humidity, d.wind_speed].every(Number.isFinite) ||
      at <= (points.at(-1)?.at ?? 0)
    )
      throw new Error('Invalid MET forecast');
    points.push({
      at,
      temp: d.air_temperature,
      humidity: d.relative_humidity,
      wind: d.wind_speed,
      direction: d.wind_from_direction,
      pressure: d.air_pressure_at_sea_level,
      rain: interval?.details?.precipitation_amount,
      code: metCode(symbol, d.cloud_area_fraction),
      night: symbol.endsWith('_night') ? true : symbol.endsWith('_day') ? false : undefined,
    });
  }
  return points;
}

export function metCoordinates(city: City) {
  return 'lat=' + Number(city.lat.toFixed(4)) + '&lon=' + Number(city.lon.toFixed(4));
}
export function modelKey(city: City) {
  return 'lifetab:met-v1:' + metCoordinates(city);
}
export async function fetchMet(city: City, signal: AbortSignal): Promise<Model> {
  const cached = readStale<Model>(modelKey(city));
  // Even manual refresh must respect MET's Expires header. Use browser HTTP caching
  // for conditional requests so the cross-origin request stays a simple GET.
  if (cached && cached.expires > Date.now() && cached.points?.length) return cached;
  const response = await fetch(weatherEndpoint('forecast') + '?' + metCoordinates(city), {
    signal,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
  if (!response.ok) throw new Error(String(response.status));
  const points = parseMet(await response.json());
  const fetched = Date.now();
  if (points.at(-1)!.at < fetched - HOUR || points[0].at > fetched + HOUR)
    throw new Error('Outdated MET forecast');
  const expires = Date.parse(response.headers.get('Expires') ?? '');
  return {
    points,
    expires: Number.isFinite(expires) ? Math.max(expires, fetched + 60000) : fetched + 30 * 60000,
  };
}

export function localClock(city: City) {
  const zone = lookup(city.lat, city.lon);
  // Chinese locations use Beijing time, including western Xinjiang.
  const timeZone = zone === 'Asia/Urumqi' ? 'Asia/Shanghai' : zone;
  const fmt = new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  return (ms: number) => (Number.isFinite(ms) ? fmt.format(ms).replace(' ', 'T') : '');
}
export function forecastFromMet(
  points: Point[],
  city: City,
  now: number,
  f: boolean,
): Forecast | null {
  const local = localClock(city);
  const i = Math.max(
    0,
    points.findLastIndex((p) => p.at <= now),
  );
  const p = points[i];
  if (!p || Math.abs(now - p.at) > HOUR) return null;
  const today = local(now).slice(0, 10);
  const groups = new Map<string, Point[]>();
  for (const sample of points) {
    const date = local(sample.at).slice(0, 10);
    if (date < today) continue;
    if (!groups.has(date)) groups.set(date, []);
    groups.get(date)!.push(sample);
  }
  if (!groups.has(today)) groups.set(today, [p]);
  const daily: Forecast['daily'] = {
    time: [],
    temperature_2m_max: [],
    temperature_2m_min: [],
    weather_code: [],
    sunrise: [],
    sunset: [],
    precipitation_sum: [],
  };
  for (const [date, samples] of [...groups].sort(([a], [b]) => a.localeCompare(b)).slice(0, 8)) {
    const temps = samples.map((s) => celsiusToUnit(s.temp, f));
    daily.time.push(date);
    daily.temperature_2m_min.push(Math.min(...temps));
    daily.temperature_2m_max.push(Math.max(...temps));
    // Prefer precipitation if present, otherwise use the most frequent sky condition.
    const codes = samples.map((s) => s.code);
    const severe = Math.max(...codes);
    const counts = new Map<number, number>();
    for (const code of codes) counts.set(code, (counts.get(code) ?? 0) + 1);
    const common = [...counts].sort((a, b) => b[1] - a[1])[0][0];
    daily.weather_code.push(severe >= 61 ? severe : common);
    daily.precipitation_sum!.push(samples.reduce((sum, s) => sum + (s.rain ?? 0), 0));
    const sun = getTimes(new Date(samples[Math.floor(samples.length / 2)].at), city.lat, city.lon);
    daily.sunrise!.push(local(+sun.sunrise));
    daily.sunset!.push(local(+sun.sunset));
  }
  const currentTime = local(now);
  const rise = daily.sunrise![0],
    set = daily.sunset![0];
  const day = rise && set ? currentTime >= rise && currentTime < set : !p.night;
  const hours = points.slice(i, i + 24).filter((s, j) => s.at - p.at === j * HOUR);
  return {
    current: {
      time: local(p.at),
      temperature_2m: celsiusToUnit(p.temp, f),
      relative_humidity_2m: p.humidity,
      wind_speed_10m: p.wind * (f ? 2.236936 : 3.6),
      wind_direction_10m: p.direction,
      weather_code: p.code,
      is_day: day ? 1 : 0,
      sea_level_pressure: p.pressure,
      precipitation: p.rain,
    },
    hourly: {
      time: hours.map((s) => local(s.at)),
      temperature_2m: hours.map((s) => celsiusToUnit(s.temp, f)),
      weather_code: hours.map((s) => s.code),
      precipitation: hours.map((s) => s.rain ?? 0),
    },
    daily,
  };
}

// Local history contains only model estimates for hours actually viewed, never future highs/lows.
type DayRecord = { date: string; min: number; max: number; code: number };
const historyKey = (city: City) => 'lifetab:met-history:' + metCoordinates(city);
export function previousDates(today: string) {
  return Array.from({ length: 7 }, (_, i) =>
    new Date(Date.parse(today) - (7 - i) * DAY).toISOString().slice(0, 10),
  );
}
export function readRecords(city: City, today: string) {
  const saved = readStale<DayRecord[]>(historyKey(city));
  const dates = [...previousDates(today), today];
  return Array.isArray(saved)
    ? saved.filter(
        (s) => s && dates.includes(s.date) && [s.min, s.max, s.code].every(Number.isFinite),
      )
    : [];
}
export function recordHour(city: City, date: string, temp: number, code: number) {
  const records = readRecords(city, date);
  const day = records.find((d) => d.date === date);
  if (day) {
    day.min = Math.min(day.min, temp);
    day.max = Math.max(day.max, temp);
    day.code = code;
  } else records.push({ date, min: temp, max: temp, code });
  writeCache(historyKey(city), records);
}
export function localPast(city: City, today: string, f: boolean): Forecast['daily'] {
  const records = readRecords(city, today);
  const dates = previousDates(today);
  const days = dates.map((date) => records.find((r) => r.date === date));
  return {
    time: dates,
    weather_code: days.map((d) => d?.code ?? NaN),
    temperature_2m_min: days.map((d) => (d ? celsiusToUnit(d.min, f) : NaN)),
    temperature_2m_max: days.map((d) => (d ? celsiusToUnit(d.max, f) : NaN)),
  };
}
export function useMetForecast(city: City) {
  const f = useSettings((s) => s.tempUnit) === 'f';
  const now = useNow(60000);
  const feed = useFeed(modelKey(city), (signal) => fetchMet(city, signal), 5 * 60000);
  const model = feed.data;
  const data = useMemo(
    () => (model ? forecastFromMet(model.points, city, +now, f) : null),
    [model, city, now, f],
  );
  const today = data?.daily.time[0];
  const hour = data?.current.time;
  const temp = data?.current.temperature_2m;
  const code = data?.current.weather_code;
  useEffect(() => {
    if (!today || temp === undefined || code === undefined || feed.error || document.hidden) return;
    recordHour(city, today, f ? (temp - 32) / 1.8 : temp, code);
  }, [city, today, hour, temp, code, f, feed.error]);
  return {
    ...feed,
    data,
    error: feed.error || Boolean(model && !data),
    nextUpdate: model?.expires,
  };
}
