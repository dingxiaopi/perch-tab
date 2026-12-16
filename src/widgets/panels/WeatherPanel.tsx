/** 天气详情：逐小时、7 天预报、空气质量与生活指数。 */
import type { ReactNode } from 'react';
import {
  Droplets,
  Gauge,
  MapPin,
  RefreshCw,
  Sunrise,
  Sunset,
  Thermometer,
  Wind,
  type LucideIcon,
} from 'lucide-react';
import { t } from '@/i18n';
import { fmtHour, fmtWeekdayShort, parseYmd } from '@/lib/date';
import { cn } from '@/lib/utils';
import {
  aqiLevel,
  backdrop,
  classify,
  iconFor,
  useAirQuality,
  useForecast,
  uvLevel,
  windDir,
  type Forecast,
} from '@/lib/weather';
import { useData } from '@/store/data';
import { useSettings } from '@/store/settings';
import { useUI } from '@/store/ui';
import type { PanelProps } from '../registry';

const hhmm = (iso?: string) => (iso ? iso.slice(11, 16) : '--:--');

export default function WeatherPanel({ id }: PanelProps) {
  const city = useData((s) => s.city);
  const { data, error, loading, reload } = useForecast(city);
  const aqi = useAirQuality(city);
  const unit = useSettings((s) => s.tempUnit);
  const changeCity = () =>
    useUI.getState().openModal({ type: 'city', back: { type: 'widget', kind: 'weather', id } });

  if (!data) {
    return (
      <div className="flex h-72 flex-col items-center justify-center gap-3 text-muted">
        {error ? (
          <>
            <span className="text-[13px]">{t('weather.unavailable')}</span>
            <button
              onClick={() => void reload()}
              className="rounded-full bg-field px-4 py-1.5 text-[13px] text-fg hover:bg-hover"
            >
              {t('common.retry')}
            </button>
          </>
        ) : (
          <RefreshCw size={20} className="animate-spin" />
        )}
      </div>
    );
  }

  const c = data.current;
  const day = c.is_day === 1;
  const { kind, text } = classify(c.weather_code);
  const Icon = iconFor(kind, day);
  const hi = Math.round(data.daily.temperature_2m_max[0] ?? c.temperature_2m);
  const lo = Math.round(data.daily.temperature_2m_min[0] ?? c.temperature_2m);
  const uv = data.daily.uv_index_max?.[0];
  const windUnit = unit === 'f' ? 'mph' : 'km/h';

  return (
    <div className="scroll-thin flex min-h-0 flex-col gap-4 overflow-y-auto px-6 pb-6">
      {/* 概览 */}
      <section
        className="relative shrink-0 overflow-hidden rounded-[20px] p-5 text-white"
        style={{ background: backdrop(kind, day) }}
      >
        <div
          className="pointer-events-none absolute -right-10 -top-10 size-44 rounded-full blur-3xl"
          style={{ background: day ? 'rgb(255 236 160 / 0.45)' : 'rgb(160 180 255 / 0.2)' }}
        />
        <div className="relative flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <button
              onClick={changeCity}
              className="flex max-w-full items-center gap-1 rounded-md text-[15px] font-semibold hover:opacity-80"
              title={t('weather.switchCity')}
            >
              <span className="truncate">{city.name}</span>
              <MapPin size={13} className="shrink-0 opacity-80" />
            </button>
            {city.admin && city.admin !== city.name && (
              <div className="text-[12px] text-white/70">{city.admin}</div>
            )}
            <div className="mt-2 font-display text-[64px] font-light leading-none tracking-tight">
              {Math.round(c.temperature_2m)}°
            </div>
            <div className="mt-2 text-[14px] font-medium">{text}</div>
            <div className="text-[12.5px] text-white/80 tabular-nums">
              {t('weather.hiLo', { hi, lo })} · {t('weather.feels')}{' '}
              {Math.round(c.apparent_temperature)}°
            </div>
          </div>
          <Icon size={64} strokeWidth={1.4} className="shrink-0 drop-shadow" />
        </div>
        <Hourly data={data} />
      </section>

      <div className="grid shrink-0 gap-4 md:grid-cols-[1.15fr_1fr]">
        <Daily data={data} />
        <div className="grid grid-cols-2 content-start gap-3">
          {aqi && (
            <Stat
              icon={Gauge}
              label={t('weather.aqi')}
              value={String(Math.round(aqi.current.us_aqi))}
              extra={
                <span className="flex items-center gap-1.5">
                  <span
                    className="size-2 rounded-full"
                    style={{ background: aqiLevel(aqi.current.us_aqi).color }}
                  />
                  {aqiLevel(aqi.current.us_aqi).label}
                </span>
              }
              wide
              foot={`PM2.5 ${Math.round(aqi.current.pm2_5)} · PM10 ${Math.round(aqi.current.pm10)}`}
            />
          )}
          <Stat
            icon={Droplets}
            label={t('weather.humidity')}
            value={`${Math.round(c.relative_humidity_2m)}%`}
          />
          <Stat
            icon={Wind}
            label={t('weather.wind')}
            value={`${Math.round(c.wind_speed_10m)}`}
            unit={windUnit}
            extra={c.wind_direction_10m !== undefined ? windDir(c.wind_direction_10m) : undefined}
          />
          {uv !== undefined && (
            <Stat
              icon={Thermometer}
              label={t('weather.uv')}
              value={String(Math.round(uv))}
              extra={uvLevel(uv)}
            />
          )}
          {c.surface_pressure !== undefined && (
            <Stat
              icon={Gauge}
              label={t('weather.pressure')}
              value={String(Math.round(c.surface_pressure))}
              unit="hPa"
            />
          )}
          <Stat icon={Sunrise} label={t('weather.sunrise')} value={hhmm(data.daily.sunrise?.[0])} />
          <Stat icon={Sunset} label={t('weather.sunset')} value={hhmm(data.daily.sunset?.[0])} />
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between text-[11.5px] text-faint">
        <span>{t('weather.source')}</span>
        <button
          onClick={() => void reload()}
          className="flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-hover hover:text-fg"
        >
          <RefreshCw size={11} className={cn(loading && 'animate-spin')} />
          {t('common.refresh')}
        </button>
      </div>
    </div>
  );
}

/** 未来 24 小时 */
function Hourly({ data }: { data: Forecast }) {
  const start = Math.max(
    0,
    data.hourly.time.findIndex((time) => new Date(time).getTime() > Date.now() - 3600_000),
  );
  const hours = data.hourly.time.slice(start, start + 24).map((time, i) => ({
    time,
    label: i === 0 ? t('weather.now') : fmtHour(new Date(time)),
    temp: Math.round(data.hourly.temperature_2m[start + i] ?? 0),
    code: data.hourly.weather_code[start + i] ?? 0,
    pop: data.hourly.precipitation_probability?.[start + i] ?? 0,
  }));
  return (
    <div className="scroll-thin relative -mx-1 mt-4 flex gap-1 overflow-x-auto border-t border-white/20 pt-3">
      {hours.map((h) => {
        const I = iconFor(classify(h.code).kind);
        return (
          <div
            key={h.time}
            className="flex w-12 shrink-0 flex-col items-center gap-1.5 text-[11.5px]"
          >
            <span className="whitespace-nowrap text-white/75">{h.label}</span>
            <I size={17} strokeWidth={1.8} />
            <span className="h-3 text-[10px] text-[#a6d8ff]">{h.pop >= 20 ? `${h.pop}%` : ''}</span>
            <span className="font-medium tabular-nums">{h.temp}°</span>
          </div>
        );
      })}
    </div>
  );
}

/** 7 天预报：温度区间条（同一刻度，一眼看出冷暖变化） */
function Daily({ data }: { data: Forecast }) {
  const days = data.daily.time.slice(0, 7).map((d, i) => ({
    d,
    label: i === 0 ? t('weather.today') : fmtWeekdayShort(parseYmd(d)),
    code: data.daily.weather_code[i] ?? 0,
    max: Math.round(data.daily.temperature_2m_max[i] ?? 0),
    min: Math.round(data.daily.temperature_2m_min[i] ?? 0),
    pop: data.daily.precipitation_probability_max?.[i] ?? 0,
  }));
  const lo = Math.min(...days.map((d) => d.min));
  const hi = Math.max(...days.map((d) => d.max));
  const span = Math.max(1, hi - lo);
  return (
    <section className="rounded-[18px] bg-card p-4 shadow-[inset_0_0_0_0.5px_var(--panel-line)]">
      <h4 className="mb-2 text-[12px] font-medium text-muted">{t('weather.daily')}</h4>
      <ul className="divide-y divide-[var(--panel-line)]">
        {days.map((d) => {
          const I = iconFor(classify(d.code).kind);
          return (
            <li key={d.d} className="flex items-center gap-3 py-2 text-[13px]">
              <span className="w-11 shrink-0 font-medium">{d.label}</span>
              <span className="flex w-12 shrink-0 items-center gap-1">
                <I size={17} strokeWidth={1.8} className="text-accent" />
                {d.pop >= 20 && <span className="text-[10.5px] text-[#3a8bff]">{d.pop}%</span>}
              </span>
              <span className="w-8 shrink-0 text-right tabular-nums text-muted">{d.min}°</span>
              <span className="relative h-1.5 flex-1 rounded-full bg-field">
                <span
                  className="absolute inset-y-0 rounded-full bg-gradient-to-r from-[#5ac8fa] to-[#ff9500]"
                  style={{
                    left: `${((d.min - lo) / span) * 100}%`,
                    right: `${((hi - d.max) / span) * 100}%`,
                  }}
                />
              </span>
              <span className="w-8 shrink-0 tabular-nums">{d.max}°</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Stat({
  icon: I,
  label,
  value,
  unit,
  extra,
  foot,
  wide,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  unit?: string;
  extra?: ReactNode;
  foot?: string;
  wide?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-[16px] bg-card p-3.5 shadow-[inset_0_0_0_0.5px_var(--panel-line)]',
        wide && 'col-span-2',
      )}
    >
      <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-muted">
        <I size={13} />
        {label}
      </div>
      <div className="mt-1.5 flex items-baseline gap-1.5">
        <span className="text-[22px] font-semibold tabular-nums leading-none">{value}</span>
        {unit && <span className="text-[12px] text-muted">{unit}</span>}
        {extra && <span className="ml-auto text-[12px] text-muted">{extra}</span>}
      </div>
      {foot && <div className="mt-1.5 text-[11px] text-faint tabular-nums">{foot}</div>}
    </div>
  );
}
