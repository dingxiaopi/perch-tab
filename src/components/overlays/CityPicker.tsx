import { weatherProvider } from '@/lib/weatherApi';
import { useEffect, useRef, useState } from 'react';
import { Loader2, LocateFixed, MapPin, Search, Star } from 'lucide-react';
import { Button, TextInput } from '@/components/ui/controls';
import { Modal } from '@/components/ui/Modal';
import { getLang, t } from '@/i18n';
import { cn } from '@/lib/utils';
import { cityKey, useData, type City } from '@/store/data';
import { useUI } from '@/store/ui';

// 热门城市可直接选择，不依赖地名搜索服务。
const popular: Record<'zh' | 'en', City[]> = {
  zh: [
    { name: '北京', lat: 39.9042, lon: 116.4074 },
    { name: '上海', lat: 31.2304, lon: 121.4737 },
    { name: '广州', lat: 23.1291, lon: 113.2644 },
    { name: '深圳', lat: 22.5431, lon: 114.0579 },
    { name: '杭州', lat: 30.2741, lon: 120.1551 },
    { name: '成都', lat: 30.5728, lon: 104.0668 },
    { name: '南京', lat: 32.0603, lon: 118.7969 },
    { name: '武汉', lat: 30.5928, lon: 114.3055 },
    { name: '西安', lat: 34.3416, lon: 108.9398 },
    { name: '重庆', lat: 29.563, lon: 106.5516 },
    { name: '苏州', lat: 31.2989, lon: 120.5853 },
    { name: '香港', lat: 22.3193, lon: 114.1694 },
  ],
  en: [
    { name: 'London', lat: 51.5074, lon: -0.1278 },
    { name: 'New York', lat: 40.7128, lon: -74.006 },
    { name: 'San Francisco', lat: 37.7749, lon: -122.4194 },
    { name: 'Tokyo', lat: 35.6762, lon: 139.6503 },
    { name: 'Paris', lat: 48.8566, lon: 2.3522 },
    { name: 'Berlin', lat: 52.52, lon: 13.405 },
    { name: 'Sydney', lat: -33.8688, lon: 151.2093 },
    { name: 'Singapore', lat: 1.3521, lon: 103.8198 },
    { name: 'Toronto', lat: 43.6532, lon: -79.3832 },
    { name: 'Seoul', lat: 37.5665, lon: 126.978 },
  ],
};

function useCitySearch(query: string) {
  const [result, setResult] = useState<{ query: string; cities: City[]; failed?: boolean }>();
  const lang = getLang();
  useEffect(() => {
    if (!query) return;
    let cancelled = false;
    import('@/lib/cities')
      .then(({ searchCities }) => {
        if (!cancelled) setResult({ query, cities: searchCities(query, lang) });
      })
      .catch(() => {
        if (!cancelled) setResult({ query, cities: [], failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [query, lang]);
  return result?.query === query ? result : undefined;
}

export function CurrentCity() {
  const name = useData((s) => s.city.name);
  return t('city.current', { name });
}

export default function CityPicker() {
  const close = useUI((s) => s.closeModal);
  return (
    <Modal onClose={close} title={t('city.title')} subtitle={<CurrentCity />} width={500}>
      <CityOptions close={close} />
    </Modal>
  );
}

export function CityOptions({ close }: { close: () => void }) {
  const field = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLUListElement>(null);
  useEffect(() => {
    field.current?.focus({ preventScroll: true });
  }, []);
  const current = useData((s) => s.city);
  const saved = useData((s) => s.savedCities);
  const toggle = useData((s) => s.toggleCity);
  const [q, setQ] = useState('');
  const [locating, setLocating] = useState(false);
  const query = q.trim();
  const result = useCitySearch(query);
  const list = popular[getLang()];
  const candidates = [...saved, current, ...list].filter((c) =>
    c.name.toLowerCase().includes(query.toLowerCase()),
  );
  const matches = [...new Map(candidates.map((c) => [cityKey(c), c])).values()];
  for (const item of result?.cities ?? []) {
    const known = [...saved, current, ...list].find(
      (c) =>
        c.name === item.name &&
        Math.abs(c.lat - item.lat) < 0.1 &&
        Math.abs(c.lon - item.lon) < 0.1,
    );
    const city = known ?? item;
    // 同名热门城市的中心点与地名服务经纬度可能略有不同。
    if (
      !matches.some(
        (c) =>
          cityKey(c) === cityKey(city) ||
          (c.name === city.name &&
            Math.abs(c.lat - city.lat) < 0.1 &&
            Math.abs(c.lon - city.lon) < 0.1),
      )
    )
      matches.push(city);
  }
  const pick = (city: City) => {
    if (cityKey(city) !== cityKey(current) || city.name !== current.name) {
      useData.getState().setCity(city);
      useUI.getState().toast(t('city.switched', { name: city.name }));
    }
    close();
  };
  const locate = () => {
    const modal = useUI.getState().modal;
    if (!navigator.geolocation) return useUI.getState().toast(t('city.locateFailed'));
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (useUI.getState().modal === modal)
          pick({
            name: t('city.here'),
            lat: Number(pos.coords.latitude.toFixed(1)),
            lon: Number(pos.coords.longitude.toFixed(1)),
          });
      },
      () => {
        if (useUI.getState().modal !== modal) return;
        setLocating(false);
        useUI.getState().toast(t('city.locateFailed'));
      },
      { timeout: 8000 },
    );
  };

  function star(city: City) {
    const on = saved.some((c) => cityKey(c) === cityKey(city));
    const label = t(on ? 'batch.unstar' : 'batch.star', { name: city.name });
    return (
      <button
        aria-pressed={on}
        aria-label={label}
        title={label}
        onClick={() => toggle(city)}
        className={cn(
          'grid size-9 shrink-0 place-items-center rounded-xl hover:bg-hover',
          on ? 'text-amber-500' : 'text-muted hover:text-amber-500',
        )}
      >
        <Star size={15} fill={on ? 'currentColor' : 'none'} />
      </button>
    );
  }
  function cities(items: City[]) {
    return (
      <ul
        className={cn(
          'grid gap-2',
          getLang() === 'zh' ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 max-[386px]:grid-cols-1',
        )}
      >
        {items.map((c) => {
          const active = cityKey(c) === cityKey(current);
          return (
            <li
              key={cityKey(c)}
              className={cn(
                'flex items-center rounded-xl',
                active ? 'bg-accent-soft text-accent' : 'bg-soft',
              )}
            >
              <button
                title={[c.name, c.admin].filter(Boolean).join(' · ')}
                onClick={() => pick(c)}
                aria-current={active}
                className="flex min-w-0 flex-1 items-center gap-1 rounded-xl py-2.5 pl-3 text-[13px] font-medium hover:text-accent"
              >
                {active && <MapPin size={13} className="shrink-0" />}
                <span className="truncate">{c.name}</span>
              </button>
              {star(c)}
            </li>
          );
        })}
      </ul>
    );
  }
  const customCurrent = ![...saved, ...list].some((c) => cityKey(c) === cityKey(current));
  const popularCities = (customCurrent ? [current, ...list] : list).filter(
    (c) => !saved.some((s) => cityKey(s) === cityKey(c)),
  );
  return (
    <>
      <div className="flex shrink-0 items-center gap-2 px-5 pb-2 pt-0.5">
        <TextInput
          ref={field}
          type="search"
          aria-label={t('city.placeholder')}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) {
              e.stopPropagation();
              return;
            }
            if (e.key === 'Escape' && q) {
              e.preventDefault();
              e.stopPropagation();
              setQ('');
            }
            if (!query || !matches.length) return;
            if (e.key === 'Enter' && !e.repeat) {
              e.preventDefault();
              pick(matches[0]);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              results.current?.querySelector<HTMLButtonElement>('[data-result]')?.focus();
            }
          }}
          className="flex-1"
          leading={
            query && !result ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />
          }
          placeholder={t('city.placeholder')}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Button onClick={locate} disabled={locating}>
          {locating ? <Loader2 size={14} className="animate-spin" /> : <LocateFixed size={14} />}
          {t('city.locate')}
        </Button>
      </div>
      <div
        className={cn(
          'scroll-thin min-h-0 overflow-y-auto overscroll-contain px-5 pb-4 max-sm:h-[398px]',
          getLang() === 'zh' ? 'sm:h-[300px]' : 'sm:h-[330px]',
        )}
      >
        {query ? (
          <ul
            ref={results}
            className="divide-y divide-line"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                setQ('');
                field.current?.focus();
                return;
              }
              if (!(e.target instanceof HTMLButtonElement) || !e.target.hasAttribute('data-result'))
                return;
              const buttons = [
                ...e.currentTarget.querySelectorAll<HTMLButtonElement>('[data-result]'),
              ];
              const i = buttons.indexOf(e.target);
              if (e.key === 'ArrowUp') (buttons[i - 1] ?? field.current)?.focus();
              else if (e.key === 'ArrowDown') buttons[i + 1]?.focus();
              else return;
              e.preventDefault();
            }}
          >
            {matches.map((c) => (
              <li key={cityKey(c)} className="flex items-center">
                <button
                  data-result
                  aria-current={cityKey(c) === cityKey(current)}
                  onClick={() => pick(c)}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-xl px-2 py-3 text-left text-sm hover:bg-hover focus-visible:bg-accent-soft aria-current:text-accent"
                >
                  <MapPin size={15} className="shrink-0 text-muted" />
                  <span className="truncate font-medium">{c.name}</span>
                  <span className="truncate text-xs text-muted">{c.admin}</span>
                </button>
                {star(c)}
              </li>
            ))}
            {!matches.length && result && (
              <li role="status" className="py-8 text-center text-sm text-muted">
                {t(result.failed ? 'city.failed' : 'city.empty')}
              </li>
            )}
          </ul>
        ) : (
          <>
            <div className="mt-3 mb-2 flex flex-wrap items-center gap-2 text-[13px] font-semibold">
              {t('city.saved')}
              {!saved.length && (
                <span className="text-xs font-normal text-muted">{t('city.hint')}</span>
              )}
            </div>
            {saved.length > 0 && cities(saved)}
            {popularCities.length > 0 && (
              <>
                <h3 className="mt-4 mb-2 text-[13px] font-semibold">{t('city.popular')}</h3>
                {cities(popularCities)}
              </>
            )}
          </>
        )}
      </div>
      <p className="mx-5 shrink-0 border-t border-line py-3 text-[11px] leading-relaxed text-muted">
        {t('city.disclosure', { provider: weatherProvider })}{' '}
        <a
          href="https://www.geonames.org/"
          target="_blank"
          rel="noreferrer"
          className="text-accent hover:underline"
        >
          GeoNames
        </a>{' '}
        <a
          href="https://creativecommons.org/licenses/by/4.0/"
          target="_blank"
          rel="noreferrer"
          className="text-accent hover:underline"
        >
          CC BY 4.0
        </a>
      </p>
    </>
  );
}
