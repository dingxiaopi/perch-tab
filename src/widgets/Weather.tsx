import { Cloud, MapPin, RefreshCw } from 'lucide-react';
import { t } from '@/i18n';
import { ymd, fmtHour, fmtWeekdayShort, parseYmd } from '@/lib/date';
import { cn } from '@/lib/utils';
import { backdrop, classify, iconFor, useForecast, type Forecast } from '@/lib/weather';
import { useData } from '@/store/data';
import { useUI } from '@/store/ui';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';

export default function Weather({ cols, preview }: WidgetProps) {
  if (preview) {
    const now = Date.now();
    const sample: Forecast = {
      current: {
        temperature_2m: 24,
        weather_code: 2,
        is_day: 1,
        relative_humidity_2m: 60,
        wind_speed_10m: 4,
        apparent_temperature: 24,
      },
      hourly: {
        time: Array.from({ length: 6 }, (_, i) => new Date(now + i * 3600000).toISOString()),
        temperature_2m: [24, 25, 25, 23, 21, 20],
        weather_code: [2, 2, 0, 0, 1, 1],
      },
      daily: {
        time: Array.from({ length: 5 }, (_, i) => ymd(new Date(now + i * 86400000))),
        temperature_2m_max: [26, 28, 25, 23, 24],
        temperature_2m_min: [18, 19, 17, 16, 18],
        weather_code: [2, 1, 0, 2, 3],
      },
    };
    return <WeatherFace data={sample} cols={cols} />;
  }
  return <LiveWeather cols={cols} />;
}

function LiveWeather({ cols }: { cols: number }) {
  const city = useData((s) => s.city);
  const { data, error, loading, reload } = useForecast(city);

  if (!data) {
    return (
      <WidgetShell
        plain
        style={{ background: backdrop('partly', true) }}
        className="flex flex-col items-center justify-center gap-2 text-white"
      >
        {error ? (
          <>
            <Cloud size={28} className="opacity-80" />
            <span className="text-[12.5px] opacity-85">{t('weather.unavailable')}</span>
            <button
              data-no-drag
              onClick={reload}
              className="rounded-full bg-white/20 px-3 py-1 text-[12px] hover:bg-white/30"
            >
              {t('common.retry')}
            </button>
          </>
        ) : (
          <RefreshCw size={20} className="animate-spin opacity-70" />
        )}
      </WidgetShell>
    );
  }

  return <WeatherFace cols={cols} data={data} loading={loading} />;
}
function WeatherFace({ cols, data, loading }: { cols: number; data: Forecast; loading?: boolean }) {
  const city = useData((s) => s.city);
  const openCity = () => useUI.getState().openModal({ type: 'city' });
  const c = data.current;
  const day = c.is_day === 1;
  const { kind, text } = classify(c.weather_code);
  const Icon = iconFor(kind, day);
  const hi = Math.round(data.daily.temperature_2m_max[0] ?? c.temperature_2m);
  const lo = Math.round(data.daily.temperature_2m_min[0] ?? c.temperature_2m);
  const wide = cols >= 4;

  return (
    <WidgetShell plain style={{ background: backdrop(kind, day) }} className="text-white">
      {/* 光晕：晴天的太阳 / 夜晚的月光 */}
      <div
        className="pointer-events-none absolute -right-8 -top-8 size-32 rounded-full blur-2xl"
        style={{ background: day ? 'rgb(255 236 160 / 0.45)' : 'rgb(160 180 255 / 0.18)' }}
      />
      <div className={cn('relative flex size-full', wide ? 'gap-4 p-4' : 'flex-col p-4')}>
        <div className={cn('relative flex flex-col', wide ? 'w-[41%] shrink-0' : 'flex-1')}>
          <button
            data-no-drag
            onClick={openCity}
            className="flex max-w-full items-center gap-1 self-start rounded-md text-[13px] font-semibold hover:opacity-80"
            title={t('weather.switchCity')}
          >
            <span className="truncate">{city.name}</span>
            <MapPin size={11} className="shrink-0 opacity-80" />
          </button>
          <div
            className={cn(
              'mt-2 font-display font-medium leading-none tracking-tight',
              Math.abs(c.temperature_2m) >= 100 || c.temperature_2m <= -10
                ? 'text-[35px]'
                : 'text-[44px]',
            )}
          >
            {Math.round(c.temperature_2m)}°
          </div>
          <div className="mt-auto space-y-0.5">
            <div className="absolute right-0 top-8 drop-shadow-md">
              {day && kind === 'partly' ? (
                <svg width="36" height="34" viewBox="0 0 36 34" aria-hidden>
                  <circle cx="24" cy="11" r="9" fill="#ffce4a" />
                  <circle cx="24" cy="11" r="7.5" fill="#ffdc6e" />
                  <path d="M8 30a7 7 0 0 1-1-14 9 9 0 0 1 17.5 2A6 6 0 1 1 25 30Z" fill="white" />
                </svg>
              ) : (
                <Icon size={31} strokeWidth={1.6} />
              )}
            </div>
            <div className="text-[12.5px] font-medium">{text}</div>
            <div className="text-[11.5px] text-white/80 tabular-nums">
              {t('weather.hiLo', { hi, lo })}
            </div>
          </div>
        </div>
        {wide && <WideForecast data={data} />}
      </div>
      {loading && (
        <RefreshCw size={11} className="absolute right-3 top-3 animate-spin opacity-60" />
      )}
    </WidgetShell>
  );
}

function WideForecast({ data }: { data: Forecast }) {
  // 逐小时：从当前小时开始取 5 个点
  const nowIdx = Math.max(
    0,
    data.hourly.time.findIndex((time) => new Date(time).getTime() > Date.now() - 3600_000),
  );
  const hours = data.hourly.time.slice(nowIdx, nowIdx + 5).map((time, i) => ({
    label: i === 0 ? t('weather.now') : fmtHour(new Date(time)),
    temp: Math.round(data.hourly.temperature_2m[nowIdx + i] ?? 0),
    code: data.hourly.weather_code[nowIdx + i] ?? 0,
  }));
  // 日期是「YYYY-MM-DD」：new Date() 会按 UTC 解析，西半球会错成前一天
  const days = data.daily.time.slice(1, 5).map((day, i) => ({
    label: fmtWeekdayShort(parseYmd(day)),
    code: data.daily.weather_code[i + 1] ?? 0,
    max: Math.round(data.daily.temperature_2m_max[i + 1] ?? 0),
    min: Math.round(data.daily.temperature_2m_min[i + 1] ?? 0),
  }));
  return (
    <div className="flex min-w-0 flex-1 flex-col justify-between border-l border-white/20 pl-3">
      <div className="flex justify-between">
        {hours.map((h) => {
          const I = iconFor(classify(h.code).kind);
          return (
            <div key={h.label} className="flex flex-col items-center gap-1 text-[11px]">
              <span className="text-white/75">{h.label}</span>
              <I size={15} strokeWidth={1.8} />
              <span className="font-medium tabular-nums">{h.temp}°</span>
            </div>
          );
        })}
      </div>
      <div className="space-y-px">
        {days.map((d) => {
          const I = iconFor(classify(d.code).kind);
          return (
            <div key={d.label} className="flex items-center gap-2 text-[11.5px]">
              <span className="w-8 text-white/80">{d.label}</span>
              <I size={13} strokeWidth={1.8} />
              <span className="ml-auto tabular-nums text-white/70">{d.min}°</span>
              <span className="w-7 text-right font-medium tabular-nums">{d.max}°</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
