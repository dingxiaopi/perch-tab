import { useFeed } from '@/lib/feed';
import { celsiusToUnit, metCoordinates, localPast } from '@/lib/metNorway';
import { onlineWeather, metWeather, weatherProvider } from '@/lib/weatherApi';
/** 天气详情：逐小时、7 天预报和历史记录。 */
import { useState, type ReactNode } from 'react';
import {
  Droplets,
  Gauge,
  MapPin,
  RefreshCw,
  CloudRain,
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
  classify,
  forecastHours,
  iconFor,
  useAirQuality,
  useForecast,
  usePastWeek,
  uvLevel,
  windDir,
  type Forecast,
} from '@/lib/weather';
import { useData } from '@/store/data';
import { useSettings } from '@/store/settings';
import { useUI } from '@/store/ui';
import { WeatherIcon, WeatherScene } from '../WeatherScene';
import type { PanelProps } from '../registry';

const hhmm = (iso?: string) => (iso ? iso.slice(11, 16) : '--:--');

export default function WeatherPanel(props: PanelProps) {
  if (!onlineWeather)
    return (
      <div className="flex flex-col items-center gap-4 p-6">
        <p className="text-sm text-muted">{t('weather.disabled')}</p>
        <a
          className="rounded-xl bg-accent px-4 py-2 text-white"
          href="https://weather.com/"
          target="_blank"
          rel="noreferrer"
        >
          {t('weather.external')} ↗
        </a>
      </div>
    );
  return <OnlineWeatherPanel {...props} />;
}
function OnlineWeatherPanel({ id }: PanelProps) {
  const city = useData((s) => s.city);
  const forecast = useForecast(city);
  const { data, error, loading, reload } = forecast;
  const expires = 'nextUpdate' in forecast ? forecast.nextUpdate : undefined;
  const fresh = typeof expires === 'number' && expires > Date.now() && !error;
  const [past, setPast] = useState(false);

  const unit = useSettings((s) => s.tempUnit);
  const changeCity = () =>
    useUI.getState().openModal({ type: 'city', back: { type: 'widget', kind: 'weather', id } });

  if (!data) {
    return (
      <div className="flex h-[min(640px,70vh)] flex-col items-center justify-center gap-3 text-muted">
        {error ? (
          <>
            <button
              onClick={changeCity}
              className="flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1.5 text-sm font-medium text-accent"
            >
              <MapPin size={15} />
              {city.name}
            </button>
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
  const hi = Math.round(data.daily.temperature_2m_max[0] ?? c.temperature_2m);
  const lo = Math.round(data.daily.temperature_2m_min[0] ?? c.temperature_2m);
  const uv = data.daily.uv_index_max?.[0];
  const windUnit = unit === 'f' ? 'mph' : 'km/h';

  return (
    <div className="scroll-thin flex min-h-0 flex-col gap-3 overflow-y-auto px-6 pb-4 max-sm:px-3 max-sm:pb-3">
      {/* 概览 */}
      <section className="relative shrink-0 overflow-hidden rounded-[20px] p-4 text-white [text-shadow:0_1px_4px_#0a244959]">
        <WeatherScene kind={kind} day={day} wide={false} panorama />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0c2049]/35 to-transparent" />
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
              <div className="text-[12px] text-white/90">{city.admin}</div>
            )}
            <div className="mt-1 font-display text-[56px] font-medium leading-none tracking-tight">
              {Math.round(c.temperature_2m)}°
            </div>
            <div className="mt-1 text-[14px] font-medium">{text}</div>
            <div className="text-[12.5px] text-white/95 tabular-nums">
              {t(metWeather ? 'weather.range' : 'weather.hiLo', { hi, lo })}
              {c.apparent_temperature !== undefined && (
                <>
                  {' '}
                  · {t('weather.feels')} {Math.round(c.apparent_temperature)}°
                </>
              )}
              {error && <> · {t('feed.cached')}</>}
            </div>
          </div>
          <div className="mt-6 mr-3 scale-150 max-sm:scale-125">
            <WeatherIcon kind={kind} day={day} />
          </div>
        </div>
        <Hourly data={data} />
      </section>

      <div className="grid shrink-0 gap-4 md:grid-cols-[1.15fr_1fr]">
        <Daily daily={data.daily} past={past} setPast={setPast} />
        <div className="grid grid-cols-2 gap-3">
          {!metWeather && <AirStat />}
          {c.precipitation !== undefined && (
            <Stat
              icon={CloudRain}
              label={t('weather.precipitation')}
              value={c.precipitation.toFixed(1)}
              unit="mm"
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
          {c.sea_level_pressure !== undefined && (
            <Stat
              icon={Gauge}
              label={t('weather.mslp')}
              value={String(Math.round(c.sea_level_pressure))}
              unit="hPa"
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
        {metWeather ? (
          <span className="flex flex-wrap items-center gap-x-1">
            <a
              target="_blank"
              rel="noreferrer"
              href="https://api.met.no/"
              className="hover:underline"
            >
              {t('weather.source')}
            </a>{' '}
            ·
            <a
              target="_blank"
              rel="noreferrer"
              href="https://creativecommons.org/licenses/by/4.0/"
              className="hover:underline"
            >
              CC BY 4.0
            </a>
          </span>
        ) : (
          <span>{weatherProvider}</span>
        )}
        <button
          onClick={() => void reload()}
          disabled={fresh || loading}
          className="flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 enabled:hover:bg-hover enabled:hover:text-fg"
        >
          <RefreshCw size={11} className={cn(loading && 'animate-spin')} />
          {fresh ? t('weather.cached') : t('common.refresh')}
        </button>
      </div>
    </div>
  );
}

function AirStat() {
  const city = useData((s) => s.city);
  const aqi = useAirQuality(city);
  return aqi ? (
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
  ) : null;
}

/** 未来 24 小时 */
function Hourly({ data }: { data: Forecast }) {
  const hours = forecastHours(data, 24).map((h, i) => ({
    ...h,
    label: i === 0 ? t('weather.now') : fmtHour(new Date(h.time)),
  }));

  const showRain = hours.some((x) => (x.rain ?? 0) > 0 || x.pop >= 20);
  return (
    <div className="scroll-thin relative mt-3 flex snap-x gap-1 overflow-x-auto rounded-2xl bg-[#0b2042]/40 p-2 backdrop-blur-lg">
      {hours.map((h) => {
        const I = iconFor(classify(h.code).kind, h.day);
        return (
          <div
            key={h.time}
            className="flex w-[calc((100%-44px)/12)] min-w-[45px] shrink-0 snap-start flex-col items-center gap-1 text-[11.5px]"
          >
            <span className="whitespace-nowrap text-white/90">{h.label}</span>
            <I size={17} strokeWidth={1.8} />
            {showRain && (
              <span className="h-3 text-[10px] text-[#a6d8ff]">
                {h.rain ? h.rain + 'mm' : h.pop >= 20 ? `${h.pop}%` : ''}
              </span>
            )}
            <span className="font-medium tabular-nums">{h.temp}°</span>
          </div>
        );
      })}
    </div>
  );
}

/** 7 天预报：温度区间条（同一刻度，一眼看出冷暖变化） */
function Daily({
  daily,
  past,
  setPast,
}: {
  daily: Forecast['daily'];
  past: boolean;
  setPast: (past: boolean) => void;
}) {
  return (
    <section className="flex min-w-0 flex-col rounded-[18px] bg-card p-3.5 shadow-[inset_0_0_0_0.5px_var(--panel-line)]">
      <div className="mb-1 flex shrink-0 rounded-[11px] bg-soft p-0.5">
        {[false, true].map((history) => (
          <button
            key={String(history)}
            aria-pressed={past === history}
            onClick={() => setPast(history)}
            className="flex-1 rounded-[9px] py-1.5 text-xs font-medium text-muted hover:text-fg aria-pressed:bg-card aria-pressed:text-accent aria-pressed:shadow-sm"
          >
            {t(history ? 'weather.past' : 'weather.daily')}
          </button>
        ))}
      </div>
      {past ? (
        metWeather ? (
          <StationWeek today={daily.time[0]!} />
        ) : (
          <PastWeek today={daily.time[0]!} />
        )
      ) : (
        <DailyRows daily={daily} />
      )}
    </section>
  );
}

function StationWeek({ today }: { today: string }) {
  const city = useData((s) => s.city);
  const f = useSettings((s) => s.tempUnit) === 'f';
  const daily = localPast(city, today, f);
  const { data, error } = useFeed(
    'lifetab:observations:' + metCoordinates(city) + ':' + today,
    async (signal) => {
      const { loadObservations } = await import('@/lib/observations');
      return loadObservations(city, today, signal);
    },
    6 * 3600000,
  );
  const counts = daily.time.map((date, i) => {
    const observation = data?.days[date];
    if (!observation) return 0;
    daily.temperature_2m_min[i] = celsiusToUnit(observation.min, f);
    daily.temperature_2m_max[i] = celsiusToUnit(observation.max, f);
    return observation.hours;
  });

  return (
    <>
      <DailyRows daily={daily} past counts={counts} />
      <p className="mt-1 text-[11px] text-muted" role="status">
        {!error && !data ? (
          t('weather.historyLoading')
        ) : data && counts.some(Boolean) ? (
          <>
            <a
              href="https://meteostat.net/docs/license"
              target="_blank"
              rel="noreferrer"
              className="hover:underline"
            >
              Meteostat · METAR {data.station}{' '}
            </a>
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noreferrer"
              className="hover:underline"
            >
              CC BY 4.0
            </a>
            <br />
            {t('weather.observations')}
          </>
        ) : (
          t('weather.historyNote')
        )}
      </p>
    </>
  );
}

function PastWeek({ today }: { today: string }) {
  const city = useData((s) => s.city);
  const { data, error, reload } = usePastWeek(city, today);
  if (data) return <DailyRows daily={data} past />;
  return (
    <div
      role="status"
      className="flex min-h-[245px] flex-1 flex-col items-center justify-center gap-3 text-[13px] text-muted"
    >
      {error ? (
        <>
          {t('weather.unavailable')}
          <button
            onClick={reload}
            className="rounded-full bg-soft px-3 py-1.5 text-accent hover:bg-hover"
          >
            {t('common.retry')}
          </button>
        </>
      ) : (
        <RefreshCw size={18} className="animate-spin" />
      )}
    </div>
  );
}

function DailyRows({
  daily,
  past = false,
  counts,
}: {
  daily: Forecast['daily'];
  past?: boolean;
  counts?: number[];
}) {
  const days = daily.time.slice(0, 7).map((d, i) => ({
    d,
    label: !past && i === 0 ? t('weather.today') : fmtWeekdayShort(parseYmd(d)),
    count: counts?.[i],
    code: daily.weather_code[i] ?? 0,
    max: Math.round(daily.temperature_2m_max[i] ?? 0),
    min: Math.round(daily.temperature_2m_min[i] ?? 0),
    pop: daily.precipitation_probability_max?.[i] ?? 0,
    rain: daily.precipitation_sum?.[i] ?? 0,
  }));
  const lo = Math.min(...days.map((d) => d.min).filter(Number.isFinite));
  const hi = Math.max(...days.map((d) => d.max).filter(Number.isFinite));
  const span = Math.max(1, hi - lo);
  return (
    <ul className="grid flex-1 auto-rows-fr divide-y divide-[var(--panel-line)]">
      {days.map((d) => {
        if (!Number.isFinite(d.max))
          return (
            <li
              key={d.d}
              className="flex items-center gap-1.5 py-2 text-[13px] tabular-nums text-muted"
            >
              <span className="w-9 shrink-0">{d.label}</span>
              <time dateTime={d.d} className="w-9 text-[11px]">
                {d.d.slice(5).replace('-', '/')}
              </time>
              <span className="ml-auto text-[11px]">{t('weather.noRecord')}</span>
            </li>
          );
        const { kind, text } = classify(d.code);
        const I = iconFor(kind);
        return (
          <li
            key={d.d}
            className="flex items-center gap-1.5 py-2 text-[13px] tabular-nums max-sm:gap-1"
          >
            <span className="w-9 shrink-0 font-medium">{d.label}</span>
            <time dateTime={d.d} className="w-9 shrink-0 text-[11px] text-muted">
              {d.d.slice(5).replace('-', '/')}
            </time>
            {counts ? (
              <span className="w-16 shrink-0 text-[11px] text-accent">
                {d.count ? t('weather.samples', { n: d.count }) : t('weather.local')}
              </span>
            ) : (
              <>
                {' '}
                <span title={text} className="flex w-16 shrink-0 items-center gap-1">
                  <I
                    aria-label={text}
                    size={17}
                    strokeWidth={1.8}
                    className="shrink-0 text-accent"
                  />
                  <span className="text-[10.5px] text-accent">
                    {past || metWeather
                      ? d.rain > 0
                        ? d.rain.toFixed(1) + 'mm'
                        : ''
                      : d.pop >= 20
                        ? d.pop + '%'
                        : ''}
                  </span>
                </span>
              </>
            )}
            <span className="w-7 shrink-0 text-right text-muted">{d.min}°</span>
            <span className="relative h-1.5 flex-1 rounded-full bg-field">
              <span
                className="absolute inset-y-0 min-w-1 rounded-full bg-gradient-to-r from-[#5ac8fa] to-[#ff9500]"
                style={{
                  left: `${((d.min - lo) / span) * 100}%`,
                  right: `${((hi - d.max) / span) * 100}%`,
                }}
              />
            </span>
            <span className="w-7 shrink-0 tabular-nums">{d.max}°</span>
          </li>
        );
      })}
    </ul>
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
        'flex flex-col justify-center rounded-[16px] bg-card p-3.5 shadow-[inset_0_0_0_0.5px_var(--panel-line)]',
        wide && 'col-span-2',
      )}
    >
      <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-muted">
        <I size={13} />
        {label}
      </div>
      <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5">
        <span className="text-[22px] font-semibold tabular-nums leading-none">{value}</span>
        {unit && <span className="text-[12px] text-muted">{unit}</span>}
        {extra && <span className="ml-auto text-[12px] text-muted">{extra}</span>}
      </div>
      {foot && <div className="mt-1.5 text-[11px] text-faint tabular-nums">{foot}</div>}
    </div>
  );
}
