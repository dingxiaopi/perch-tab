import raw from '@/data/metar.tsv?raw';
import type { City } from '@/store/data';
import { localClock, previousDates } from './metNorway';

// Meteostat station metadata (CC BY 4.0). Only the station ID and UTC year leave this device.
const stations = raw
  .trim()
  .split('\n')
  .map((line) => {
    const [id, icao, lat, lon] = line.split('\t');
    return { id, icao, lat: Number(lat), lon: Number(lon) };
  });
export function nearbyStation(city: City) {
  const rad = Math.PI / 180;
  let best: (typeof stations)[number] | undefined;
  let min = Math.sin(50 / (2 * 6371)) ** 2;
  for (const station of stations) {
    const dlat = station.lat - city.lat;
    if (Math.abs(dlat) > 0.46) continue;
    const dist =
      Math.sin((dlat * rad) / 2) ** 2 +
      Math.cos(station.lat * rad) *
        Math.cos(city.lat * rad) *
        Math.sin(((station.lon - city.lon) * rad) / 2) ** 2;
    if (dist < min) {
      min = dist;
      best = station;
    }
  }
  return best;
}

export type Observations = {
  station: string;
  days: Record<string, { min: number; max: number; hours: number }>;
};
const DAY = 86400000;
export function observations(csv: string, city: City, today: string): Observations['days'] {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  const fields = header.split(',');
  const [year, month, day, hour, temp, source] = [
    'year',
    'month',
    'day',
    'hour',
    'temp',
    'temp_source',
  ].map((k) => fields.indexOf(k));
  if ([year, month, day, hour, temp, source].includes(-1))
    throw new Error('Invalid Meteostat columns');
  const local = localClock(city);
  const dates = new Set(previousDates(today));
  const midnight = Date.parse(today);
  const hours = new Set<number>();
  const days: Observations['days'] = {};
  for (const line of lines) {
    const cols = line.split(',');
    // The same dump contains model gap fills and future predictions. Never label those as observations.
    if (cols[source] !== 'metar' || !cols[temp]?.trim()) continue;
    const value = Number(cols[temp]);
    const at = Date.UTC(+cols[year], +cols[month] - 1, +cols[day], +cols[hour]);
    if (
      !Number.isFinite(at) ||
      at < midnight - 8 * DAY ||
      at >= midnight + DAY ||
      hours.has(at) ||
      !Number.isFinite(value)
    )
      continue;
    const date = local(at).slice(0, 10);
    if (!dates.has(date)) continue;
    hours.add(at);
    const row = (days[date] ??= { min: value, max: value, hours: 0 });
    row.min = Math.min(row.min, value);
    row.max = Math.max(row.max, value);
    row.hours++;
  }
  return days;
}

async function loadYear(id: string, year: number, signal: AbortSignal) {
  const res = await fetch('https://data.meteostat.net/hourly/' + year + '/' + id + '.csv.gz', {
    signal,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
  if (!res.ok || !res.body) throw new Error('Meteostat ' + res.status);
  const stream = res.body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}
export async function loadObservations(
  city: City,
  today: string,
  signal: AbortSignal,
): Promise<Observations> {
  const station = nearbyStation(city);
  if (!station || typeof DecompressionStream === 'undefined') return { station: '', days: {} };
  const end = Date.parse(today);
  const years = new Set([
    new Date(end - 8 * DAY).getUTCFullYear(),
    new Date(end + DAY - 1).getUTCFullYear(),
  ]);
  const results = await Promise.allSettled([...years].map((y) => loadYear(station.id, y, signal)));
  const files = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  if (!files.length) throw new Error('Station unavailable');
  const days: Observations['days'] = {};
  for (const file of files) {
    for (const [date, row] of Object.entries(observations(file, city, today))) {
      const previous = days[date];
      days[date] = previous
        ? {
            hours: previous.hours + row.hours,
            min: Math.min(previous.min, row.min),
            max: Math.max(previous.max, row.max),
          }
        : row;
    }
  }
  return { station: station.icao, days };
}
