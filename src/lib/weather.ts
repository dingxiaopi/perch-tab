/**
 * 天气数据（Open-Meteo，免费、无需 key、支持 CORS）。
 * 组件和详情页共用同一份缓存：打开详情页不会重复请求。
 */
import { useCallback, useEffect, useState } from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import { t } from '@/i18n';
import type { City } from '@/store/data';
import { useSettings } from '@/store/settings';
import { readCache, readStale, writeCache } from './hooks';

export interface Forecast {
  current: {
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    weather_code: number;
    is_day: number;
    wind_speed_10m: number;
    wind_direction_10m?: number;
    surface_pressure?: number;
    precipitation?: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    weather_code: number[];
    precipitation_probability?: number[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    sunrise?: string[];
    sunset?: string[];
    uv_index_max?: number[];
    precipitation_probability_max?: number[];
  };
}

export type Kind = 'clear' | 'partly' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm';

export function classify(code: number): { kind: Kind; text: string } {
  if (code === 0) return { kind: 'clear', text: t('weather.clear') };
  if (code <= 2)
    return { kind: 'partly', text: t(code === 1 ? 'weather.mostlyClear' : 'weather.partly') };
  if (code === 3) return { kind: 'cloudy', text: t('weather.overcast') };
  if (code === 45 || code === 48) return { kind: 'fog', text: t('weather.fog') };
  if (code >= 51 && code <= 57) return { kind: 'drizzle', text: t('weather.drizzle') };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82))
    return {
      kind: 'rain',
      text: t(
        code === 61 || code === 80
          ? 'weather.lightRain'
          : code === 65 || code === 82
            ? 'weather.heavyRain'
            : 'weather.rain',
      ),
    };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86)
    return { kind: 'snow', text: t(code === 71 ? 'weather.lightSnow' : 'weather.snow') };
  if (code >= 95) return { kind: 'storm', text: t('weather.storm') };
  return { kind: 'cloudy', text: t('weather.partly') };
}

export function iconFor(kind: Kind, day = true): LucideIcon {
  switch (kind) {
    case 'clear':
      return day ? Sun : Moon;
    case 'partly':
      return day ? CloudSun : CloudMoon;
    case 'cloudy':
      return Cloud;
    case 'fog':
      return CloudFog;
    case 'drizzle':
      return CloudDrizzle;
    case 'rain':
      return CloudRain;
    case 'snow':
      return CloudSnow;
    case 'storm':
      return CloudLightning;
  }
}

export function backdrop(kind: Kind, day: boolean): string {
  if (!day) {
    if (kind === 'clear' || kind === 'partly')
      return 'linear-gradient(160deg,#1b2a58 0%,#0e1530 100%)';
    return 'linear-gradient(160deg,#2a3448 0%,#141a26 100%)';
  }
  switch (kind) {
    case 'clear':
      return 'linear-gradient(160deg,#3a8bff 0%,#62b6ff 60%,#8fd3ff 100%)';
    case 'partly':
      return 'linear-gradient(160deg,#4a8fe0 0%,#7fb2e6 100%)';
    case 'cloudy':
    case 'fog':
      return 'linear-gradient(160deg,#6f7f96 0%,#9aa8ba 100%)';
    case 'drizzle':
    case 'rain':
      return 'linear-gradient(160deg,#4a5c78 0%,#6f8199 100%)';
    case 'snow':
      return 'linear-gradient(160deg,#8fa9c8 0%,#c3d4e6 100%)';
    case 'storm':
      return 'linear-gradient(160deg,#3a3f58 0%,#5a5e78 100%)';
  }
}

const TTL = 20 * 60_000;

export function useForecast(city: City) {
  const unit = useSettings((s) => s.tempUnit);
  const key = `lifetab:weather2:${unit}:${city.lat.toFixed(2)},${city.lon.toFixed(2)}`;
  const [data, setData] = useState<Forecast | null>(
    () => readCache<Forecast>(key, TTL) ?? readStale<Forecast>(key),
  );
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = useCallback(
    async (force = false) => {
      if (!force && readCache<Forecast>(key, TTL)) return;
      setLoading(true);
      try {
        const url =
          `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}` +
          '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m,wind_direction_10m,surface_pressure,precipitation' +
          '&hourly=temperature_2m,weather_code,precipitation_probability' +
          '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max' +
          '&timezone=auto&forecast_days=8' +
          (unit === 'f' ? '&temperature_unit=fahrenheit&wind_speed_unit=mph' : '');
        const res = await fetch(url);
        if (!res.ok) throw new Error(String(res.status));
        const json = (await res.json()) as Forecast;
        writeCache(key, json);
        setData(json);
        setError(false);
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    },
    [key, city.lat, city.lon, unit],
  );

  useEffect(() => {
    setData(readCache<Forecast>(key, TTL) ?? readStale<Forecast>(key));
    void load();
    // 后台标签页不轮询；回到页面时若缓存已过期再刷新（load 内部会先查缓存）
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, TTL);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [key, load]);

  return { data, error, loading, reload: () => load(true) };
}

/* ───────── 空气质量 ───────── */

export interface AirQuality {
  current: { us_aqi: number; pm2_5: number; pm10: number; ozone?: number };
}

/** 美国 AQI 分级（0–500），返回等级文案和颜色 */
export function aqiLevel(aqi: number): { label: string; color: string } {
  if (aqi <= 50) return { label: t('aqi.good'), color: '#34c759' };
  if (aqi <= 100) return { label: t('aqi.moderate'), color: '#ffcc00' };
  if (aqi <= 150) return { label: t('aqi.usg'), color: '#ff9500' };
  if (aqi <= 200) return { label: t('aqi.unhealthy'), color: '#ff3b30' };
  if (aqi <= 300) return { label: t('aqi.very'), color: '#af52de' };
  return { label: t('aqi.hazardous'), color: '#8e1b3a' };
}

export function useAirQuality(city: City): AirQuality | null {
  const key = `lifetab:aqi:${city.lat.toFixed(2)},${city.lon.toFixed(2)}`;
  const [data, setData] = useState<AirQuality | null>(() => readCache<AirQuality>(key, TTL));
  useEffect(() => {
    if (readCache<AirQuality>(key, TTL)) return;
    const ctrl = new AbortController();
    fetch(
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${city.lat}&longitude=${city.lon}&current=us_aqi,pm2_5,pm10,ozone`,
      { signal: ctrl.signal },
    )
      .then((r) => (r.ok ? (r.json() as Promise<AirQuality>) : null))
      .then((json) => {
        if (!json?.current) return;
        writeCache(key, json);
        setData(json);
      })
      .catch(() => {
        /* 空气质量是可选信息，失败就不显示 */
      });
    return () => ctrl.abort();
  }, [key, city.lat, city.lon]);
  return data;
}

/** 紫外线指数分级 */
export function uvLevel(uv: number): string {
  if (uv < 3) return t('uv.low');
  if (uv < 6) return t('uv.moderate');
  if (uv < 8) return t('uv.high');
  if (uv < 11) return t('uv.veryHigh');
  return t('uv.extreme');
}

/** 风向（度）→ 八方位 */
export function windDir(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
  return t(`wind.${dirs[Math.round(deg / 45) % 8]!}`);
}
