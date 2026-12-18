import { lazy, Suspense, useState } from 'react';
import { WallpaperPreview } from './WallpaperPreview';
import { Expand, Shuffle, Star, Check } from 'lucide-react';
import {
  dayNumber,
  rotateWallpaper,
  wallpaperPresets,
  type Wallpaper,
  type WallpaperPreset,
} from '@/data/wallpapers';
import { t } from '@/i18n';
import { cn } from '@/lib/utils';
import { useSettings } from '@/store/settings';
import { Button, Segmented } from '../ui/controls';
import { useNow } from '@/lib/hooks';

const LiveWallpaper = lazy(() => import('@/components/shell/LiveWallpaper'));

export function WallpaperGallery({
  wp,
  choose,
}: {
  wp: Wallpaper;
  choose: (wp: Wallpaper) => void;
}) {
  const [view, setView] = useState<'all' | 'saved'>('all');
  const [preview, setPreview] = useState<string>();
  const favorites = useSettings((s) => s.favorites);
  const daily = useSettings((s) => s.wallpaperDaily);
  const onlySaved = useSettings((s) => s.wallpaperFavoritesOnly);
  const all = wallpaperPresets();
  const saved = all.filter((p) => favorites.includes(p.key));
  const day = dayNumber(useNow(60000));
  const active = daily ? rotateWallpaper(wp, day, onlySaved ? favorites : undefined) : wp;
  const current = (p: WallpaperPreset) =>
    p.wallpaper.type === active.type && p.wallpaper.value === active.value;
  const collection = view === 'all' ? all : saved;
  const alternatives = collection.filter((p) => !current(p));
  const canRotate = ['photo', 'gradient', 'live'].includes(active.type);
  function toggle(preset: WallpaperPreset) {
    const removing = favorites.includes(preset.key);
    const next = removing
      ? favorites.filter((id) => id !== preset.key)
      : [preset.key, ...favorites];
    if (removing && onlySaved && daily && saved.length <= 2) {
      const remaining = saved.find((p) => p.key !== preset.key);
      useSettings.getState().patch({
        favorites: next,
        wallpaper: remaining?.wallpaper ?? active,
        wallpaperDaily: false,
        wallpaperFavoritesOnly: false,
      });
    } else useSettings.getState().set('favorites', next);
  }
  const groups =
    view === 'saved'
      ? [{ name: '', items: saved }]
      : [
          { name: t('set.gradients'), items: all.filter((p) => p.wallpaper.type === 'gradient') },
          { name: t('set.live'), items: all.filter((p) => p.live) },
          {
            name: t('set.photos'),
            items: all.filter((p) => p.image || p.wallpaper.type === 'bing'),
          },
        ];
  return (
    <>
      <div className="mb-4 rounded-2xl border border-line p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13px] font-medium">{t('wall.rotate')}</span>
          <Segmented
            className="max-sm:[&>button]:px-2"
            value={daily ? (onlySaved ? 'saved' : 'category') : 'off'}
            options={[
              { value: 'off', label: t('wall.off') },
              { value: 'category', label: t('wall.category'), disabled: !canRotate },
              { value: 'saved', label: t('wall.saved'), disabled: saved.length < 2 },
            ]}
            onChange={(mode) =>
              useSettings.getState().patch({
                wallpaper: mode === 'saved' ? wp : active,
                wallpaperDaily: mode !== 'off',
                wallpaperFavoritesOnly: mode === 'saved',
              })
            }
          />
        </div>
        {(daily || saved.length < 2) && (
          <p className="mt-1.5 text-xs text-muted">
            {t(daily && (!onlySaved || saved.length >= 2) ? 'wall.manual' : 'wall.hint')}
          </p>
        )}
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: 'all', label: t('site.all') },
            {
              value: 'saved',
              label: (
                <>
                  <Star size={13} />
                  {t('wall.favorites')} {saved.length}
                </>
              ),
            },
          ]}
        />
        <Button
          variant="ghost"
          size="sm"
          title={t('wall.shuffle')}
          disabled={!alternatives.length}
          onClick={() =>
            choose(alternatives[Math.floor(Math.random() * alternatives.length)]!.wallpaper)
          }
        >
          <Shuffle size={14} />
          <span className="max-sm:sr-only">{t('wall.shuffle')}</span>
        </Button>
      </div>
      {preview && collection.length > 0 && (
        <WallpaperPreview
          items={collection}
          selected={preview}
          onChange={setPreview}
          close={() => setPreview(undefined)}
        />
      )}
      {groups.map(({ name, items }) => (
        <div className="mb-6" key={name}>
          {name && <h4 className="mb-2 px-1 text-[12.5px] font-medium text-muted">{name}</h4>}
          {items.length ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
              {items.map((p) => (
                <Thumb
                  key={p.key}
                  preset={p}
                  active={current(p)}
                  saved={favorites.includes(p.key)}
                  preview={() => setPreview(p.key)}
                  toggle={toggle}
                  choose={choose}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-2xl bg-field py-8 text-xs text-muted">
              <Star size={22} />
              {t('wall.empty')}
            </div>
          )}
        </div>
      ))}
    </>
  );
}

function Thumb({
  preset: p,
  active,
  saved,
  preview,
  toggle,
  choose,
}: {
  preset: WallpaperPreset;
  active: boolean;
  saved: boolean;
  preview: () => void;
  toggle: (p: WallpaperPreset) => void;
  choose: (wp: Wallpaper) => void;
}) {
  const name = p.live === 'aurora' ? p.label + ' · ' + t('set.live') : p.label;
  const starLabel = t(saved ? 'batch.unstar' : 'batch.star', { name });
  return (
    <div className="group relative aspect-[16/10]">
      <button
        aria-label={name}
        aria-pressed={active}
        onClick={() => choose(p.wallpaper)}
        className={cn(
          'relative size-full overflow-hidden rounded-xl bg-gradient-to-br from-slate-400/40 to-slate-600/40 transition-transform active:scale-[0.97]',
          active && 'ring-[2.5px] ring-accent ring-offset-2 ring-offset-panel-solid',
        )}
        style={{ background: p.background }}
      >
        {p.live && (
          <Suspense fallback={null}>
            <LiveWallpaper id={p.live} />
          </Suspense>
        )}
        {p.image && (
          <img
            src={p.image}
            alt=""
            loading="lazy"
            className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        )}
        <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 truncate bg-gradient-to-t from-black/60 to-transparent px-2 pb-1.5 pt-4 text-left text-[11.5px] font-medium text-white">
          {active && <Check size={13} strokeWidth={3} />}
          {name}
        </span>
      </button>
      <button
        className="absolute left-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-black/25 text-white transition hover:bg-black/45 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
        aria-label={t('wall.preview', { name })}
        title={t('wall.preview', { name })}
        onClick={preview}
      >
        <Expand size={13} />
      </button>
      <button
        className={cn(
          'absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full transition hover:scale-110 hover:bg-black/45 focus-visible:bg-black/45',
          saved ? 'bg-black/40 text-amber-300' : 'bg-black/20 text-white/90',
        )}
        aria-pressed={saved}
        aria-label={starLabel}
        title={starLabel}
        onClick={() => toggle(p)}
      >
        <Star size={14} fill={saved ? 'currentColor' : 'none'} />
      </button>
    </div>
  );
}
