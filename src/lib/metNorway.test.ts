import { expect, it, vi } from 'vitest';
import {
  fetchMet,
  forecastFromMet,
  localPast,
  metCode,
  modelKey,
  parseMet,
  recordHour,
} from './metNorway';
import { writeCache } from './hooks';
import { searchCities } from './cities';
const city = { name: '上海', lat: 31.230419, lon: 121.473711 };
const now = Date.parse('2026-12-20T15:00:00Z');
const payload = {
  properties: {
    timeseries: Array.from({ length: 48 + 28 }, (_, i) => ({
      time: new Date(now + (i < 48 ? i : 48 + (i - 48) * 6) * 3600000).toISOString(),
      data: {
        instant: {
          details: {
            air_temperature: i ? 6 : 0,
            relative_humidity: 65,
            wind_speed: 5,
            air_pressure_at_sea_level: 1020,
          },
        },
        [i < 48 ? 'next_1_hours' : 'next_6_hours']: {
          summary: { symbol_code: 'heavyrainshowers_night' },
          details: { precipitation_amount: 0.3 },
        },
      },
    })),
  },
};
it('按城市日期分组，跨午夜、转换温标与风速，显示降水量', () => {
  const pts = parseMet(payload);
  const data = forecastFromMet(pts, city, now, false)!;
  expect(data.daily.time.slice(0, 2)).toEqual(['2026-12-20', '2026-12-21']);
  expect(data.daily.time).toHaveLength(8);
  expect(data.daily.sunrise![0]).toMatch(/2026-12-20T06:/);
  expect(data.current).toMatchObject({
    temperature_2m: 0,
    wind_speed_10m: 18,
    is_day: 0,
    precipitation: 0.3,
    weather_code: 65,
  });
  expect(data.hourly.time).toHaveLength(24);
  const f = forecastFromMet(pts, city, now + 3600000, true)!;
  expect(f.current.temperature_2m).toBeCloseTo(42.8);
  expect(f.current.wind_speed_10m).toBeCloseTo(11.185, 2);
  expect(f.daily.time[0]).toBe('2026-12-21');
  expect(f.daily.weather_code[5]).toBe(65);
  const ny = forecastFromMet(pts, { name: 'New York', lat: 40.7128, lon: -74.006 }, now, true)!;
  expect(ny.current.time).toBe('2026-12-20T10:00');
  expect(ny.current.is_day).toBe(1);
  expect(ny.current.temperature_2m).toBe(32);
});
it('恶劣天气、降雪、无效响应与过时预报', () => {
  expect(metCode('lightsleetandthunder')).toBe(95);
  expect(metCode('lightsnowshowers_night')).toBe(71);
  expect(metCode('fair_day')).toBe(1);
  expect(() => parseMet({})).toThrow();
  expect(() =>
    parseMet({
      properties: { timeseries: [{ time: 'invalid', data: { instant: { details: {} } } }] },
    }),
  ).toThrow();
  expect(forecastFromMet(parseMet(payload), city, now + 30 * 86400000, false)).toBeNull();
});
it('本地记录只有已查看的小时，按城市隔离，只展示过去七天', () => {
  const items = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => items.get(k),
    setItem: (k: string, v: string) => items.set(k, v),
  });
  try {
    recordHour(city, '2026-12-01', 28, 3);
    recordHour(city, '2026-12-19', 5, 2);
    recordHour(city, '2026-12-19', 1, 61);
    recordHour(city, '2026-12-20', 4, 0);
    const d = localPast(city, '2026-12-20', false);
    expect(d.time[0]).toBe('2026-12-13');
    expect(d.temperature_2m_min.filter(Number.isFinite)).toEqual([1]);
    expect(d.temperature_2m_max.filter(Number.isFinite)).toEqual([5]);
    expect(localPast(city, '2026-12-20', true).temperature_2m_min[6]).toBeCloseTo(33.8);
    expect(
      localPast({ ...city, lat: 39 }, '2026-12-20', false).weather_code.every(Number.isNaN),
    ).toBe(true);
  } finally {
    vi.unstubAllGlobals();
  }
});
it('遵守 Expires，避免重复请求，坐标最多四位小数', async () => {
  const items = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => items.get(k),
    setItem: (k: string, v: string) => items.set(k, v),
  });
  vi.useFakeTimers();
  vi.setSystemTime(now);
  const get = vi.fn(() =>
    Promise.resolve(
      Response.json(payload, { headers: { Expires: new Date(now + 3600000).toUTCString() } }),
    ),
  );
  vi.stubGlobal('fetch', get);
  try {
    const signal = new AbortController().signal;
    const data = await fetchMet(city, signal);
    writeCache(modelKey(city), data);
    expect(get).toHaveBeenCalledWith(
      'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=31.2304&lon=121.4737',
      expect.anything(),
    );
    vi.setSystemTime(now + 1800000);
    await fetchMet(city, signal);
    expect(get).toHaveBeenCalledTimes(1);
    vi.setSystemTime(now + 3600001);
    await fetchMet(city, signal);
    expect(get).toHaveBeenCalledTimes(2);
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
it('本地城市库优先精确匹配，并支持拼音与英文', () => {
  expect(searchCities('xi an', 'zh')[0].name).toBe('西安');
  expect(searchCities('苏州市', 'zh')[0].admin).toContain('江苏');
  expect(searchCities('Tokyo', 'zh')[0].name).toBe('东京');
  expect(searchCities('伦敦', 'en')[0].name).toBe('London');
});
