import { onlineWeather, metWeather } from '@/lib/weatherApi';
import { ChevronRight, Cloud, MapPin, RefreshCw } from 'lucide-react';
import { t } from '@/i18n';
import { ymd, fmtWeekdayShort, parseYmd } from '@/lib/date';
import { cn } from '@/lib/utils';
import { WeatherIcon, WeatherScene } from './WeatherScene';
import { classify, iconFor, useForecast, type Forecast } from '@/lib/weather';
import { useData } from '@/store/data';
import { useUI } from '@/store/ui';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';

export default function Weather({ cols, preview }: WidgetProps) {
  if (!onlineWeather)
    return (
      <WidgetShell plain className="text-white">
        <WeatherScene kind="cloudy" day wide={cols >= 4} />
        <div className="relative flex size-full flex-col items-center justify-center gap-2 bg-[#0c2448]/35">
          <Cloud size={28} />
          <span className="text-sm">{t('weather.external')}</span>
        </div>
      </WidgetShell>
    );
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
        time: Array.from({ length: 7 }, (_, i) => ymd(new Date(now + i * 86400000))),
        temperature_2m_max: [26, 28, 25, 23, 24, 27, 26],
        temperature_2m_min: [18, 19, 17, 16, 18, 19, 17],
        weather_code: [2, 1, 0, 2, 3, 1, 0],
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
      <WidgetShell plain className="text-white">
        <WeatherScene kind="cloudy" day wide={cols >= 4} />
        <div className="relative flex size-full flex-col items-center justify-center gap-2 bg-[#0c2448]/35">
          <button
            data-no-drag
            title={t('weather.switchCity')}
            onClick={() => useUI.getState().openModal({ type: 'city' })}
            className="flex max-w-full items-center gap-1 px-3 text-sm font-medium hover:opacity-80"
          >
            <span className="truncate">{city.name}</span>
            <MapPin size={13} />
          </button>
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
        </div>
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
  const temp = Math.round(c.temperature_2m);
  const hi = Math.round(data.daily.temperature_2m_max[0] ?? c.temperature_2m);
  const lo = Math.round(data.daily.temperature_2m_min[0] ?? c.temperature_2m);
  const wide = cols >= 4;

  return (
    <WidgetShell plain className="text-white">
      <WeatherScene kind={kind} day={day} wide={wide} />
      <div className="relative flex size-full [text-shadow:0_1px_4px_#102f4b4d]">
        <div className={cn('flex min-w-0 flex-col p-3.5', wide ? 'w-[45%] shrink-0' : 'flex-1')}>
          <button
            data-no-drag
            onClick={openCity}
            className="flex max-w-full items-center gap-1 self-start rounded-md text-[14px] font-semibold hover:opacity-80"
            title={t('weather.switchCity')}
          >
            <span className="truncate">{city.name}</span>
            {loading ? (
              <RefreshCw size={11} className="shrink-0 animate-spin" />
            ) : (
              <MapPin size={12} className="shrink-0" />
            )}
          </button>
          <div className="mt-1 flex items-center justify-between">
            <span
              className={cn(
                'font-display leading-none font-medium tracking-[-0.055em]',
                String(temp).length >= 3 ? 'text-[33px]' : 'text-[46px]',
              )}
            >
              {temp}°
            </span>
            <WeatherIcon kind={kind} day={day} />
          </div>
          <div className="mt-auto flex items-center justify-between gap-1 text-[13px] font-semibold">
            <span className="truncate" title={text}>
              {text}
            </span>
            {!wide && (
              <span
                title={t('weather.daily')}
                className="flex shrink-0 items-center text-[11px] font-medium text-white/90"
              >
                {t('weather.week')}
                <ChevronRight size={12} />
              </span>
            )}
          </div>
          <div className="text-[11.5px] font-medium text-white/90 tabular-nums whitespace-nowrap">
            {t(metWeather ? 'weather.range' : 'weather.hiLo', { hi, lo })}
          </div>
        </div>
        {wide && <WideForecast data={data} />}
      </div>
    </WidgetShell>
  );
}

function WideForecast({ data }: { data: Forecast }) {
  const { daily } = data;
  const days = daily.time.slice(0, 7).map((date, i) => ({
    date,
    label: i === 0 ? t('weather.today') : fmtWeekdayShort(parseYmd(date)),
    code: daily.weather_code[i] ?? 0,
    min: Math.round(daily.temperature_2m_min[i] ?? 0),
    max: Math.round(daily.temperature_2m_max[i] ?? 0),
  }));
  const lo = Math.min(...days.map((d) => d.min)),
    hi = Math.max(...days.map((d) => d.max));
  const span = Math.max(1, hi - lo);
  return (
    <div className="flex min-w-0 flex-1 flex-col justify-evenly border-l border-white/20 bg-linear-to-b from-[#09274b]/45 to-[#091d39]/95 px-3 py-2">
      {days.map((d) => {
        const { kind, text } = classify(d.code);
        const Icon = iconFor(kind);
        return (
          <div key={d.date} className="flex items-center gap-1 text-[11.5px] tabular-nums">
            <span className="w-8 text-white/90">{d.label}</span>
            <Icon size={14} aria-label={text} />
            <span className="w-6 text-right text-white/75">{d.min}°</span>
            <span className="relative h-1 flex-1 rounded-full bg-white/15">
              <span
                className="absolute inset-y-0 min-w-1 rounded-full bg-linear-to-r from-sky-300 to-amber-300"
                style={{
                  left: ((d.min - lo) / span) * 100 + '%',
                  right: ((hi - d.max) / span) * 100 + '%',
                }}
              />
            </span>
            <span className="w-6 text-right font-medium">{d.max}°</span>
          </div>
        );
      })}
    </div>
  );
}
