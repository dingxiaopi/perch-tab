import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, X, SlidersHorizontal, Check } from 'lucide-react';
import type { WallpaperPreset } from '@/data/wallpapers';
import { t } from '@/i18n';
import { useSettings } from '@/store/settings';
import { WallpaperBackdrop } from '../shell/Wallpaper';
import { Slider, Button } from '../ui/controls';

export function WallpaperPreview({
  items,
  selected,
  onChange,
  close,
}: {
  items: WallpaperPreset[];
  selected: string;
  onChange: (key: string) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const index = Math.max(
    0,
    items.findIndex((p) => p.key === selected),
  );
  const preset = items[index]!;
  const [blur, setBlur] = useState(() => useSettings.getState().wallpaperBlur);
  const [dim, setDim] = useState(() => useSettings.getState().wallpaperDim);
  const [effects, setEffects] = useState(false);
  const [state, setState] = useState<'ready' | 'failed' | 'loading'>('loading');
  const [attempt, retry] = useState(0);
  const touch = useRef<{ x: number; y: number } | null>(null);
  function step(delta: number) {
    if (items.length < 2) return;
    setState('loading');
    onChange(items[(index + items.length + delta) % items.length]!.key);
  }
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  function apply() {
    useSettings
      .getState()
      .patch({
        wallpaper: preset.wallpaper,
        wallpaperDim: dim,
        wallpaperBlur: blur,
        wallpaperDaily: false,
        wallpaperFavoritesOnly: false,
      });
    close();
  }
  const arrow =
    'grid size-9 shrink-0 place-items-center rounded-full hover:bg-hover disabled:opacity-30';
  return (
    <dialog
      ref={ref}
      aria-label={t('wall.full')}
      className="fixed inset-0 m-0 h-dvh w-screen max-w-none max-h-none overflow-hidden border-0 bg-[#101525] p-0 text-white backdrop:bg-black"
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          e.preventDefault();
          close();
          return;
        }
        if (e.target instanceof HTMLInputElement) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          step(e.key === 'ArrowRight' ? 1 : -1);
        }
      }}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onTouchStart={(e) => {
        const point = e.touches[0];
        touch.current =
          point && e.target === ref.current ? { x: point.clientX, y: point.clientY } : null;
      }}
      onTouchEnd={(e) => {
        const point = e.changedTouches[0],
          start = touch.current;
        if (!point || !start) return;
        const dx = point.clientX - start.x;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(point.clientY - start.y))
          step(dx < 0 ? 1 : -1);
      }}
    >
      <WallpaperBackdrop
        key={preset.key + ':' + attempt}
        wallpaper={preset.wallpaper}
        dim={dim}
        blur={blur}
        onPreview={setState}
      />
      <button
        onClick={close}
        aria-label={t('common.close')}
        className="absolute right-5 top-5 grid size-10 place-items-center rounded-full bg-black/30 text-white backdrop-blur-lg hover:bg-black/50"
      >
        <X size={19} />
      </button>
      {state !== 'ready' && (
        <div
          role="status"
          className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-3 whitespace-nowrap text-sm"
        >
          {state === 'failed' ? (
            <>
              {t('wall.failed')}
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  retry((n) => n + 1);
                  setState('loading');
                }}
              >
                {t('common.retry')}
              </Button>
            </>
          ) : (
            <>
              <Loader2 size={18} className="animate-spin" />
              {t('wall.busy')}
            </>
          )}
        </div>
      )}
      <div className="panel absolute bottom-6 left-1/2 w-[min(440px,calc(100vw-20px))] -translate-x-1/2 rounded-3xl p-2 text-fg">
        {effects && (
          <div className="grid grid-cols-[auto_1fr] items-center gap-4 border-b border-line px-3 pt-3 pb-5 text-xs">
            {t('set.blur')}
            <Slider
              label={t('set.blur')}
              min={0}
              max={40}
              value={blur}
              onChange={setBlur}
              format={(v) => v + 'px'}
            />
            {t('set.dim')}
            <Slider
              label={t('set.dim')}
              min={0}
              max={70}
              value={dim}
              onChange={setDim}
              format={(v) => v + '%'}
            />
          </div>
        )}
        <div className="flex items-center gap-1">
          <button
            className={arrow}
            aria-label={t('wall.prev')}
            disabled={items.length < 2}
            onClick={() => step(-1)}
          >
            <ChevronLeft size={18} />
          </button>
          <div aria-live="polite" className="min-w-0 flex-1 text-center">
            <div className="truncate text-sm font-medium">{preset.label}</div>
            <div className="text-[11px] tabular-nums text-muted">
              {index + 1} / {items.length}
            </div>
          </div>
          <button
            className={arrow}
            aria-label={t('wall.next')}
            disabled={items.length < 2}
            onClick={() => step(1)}
          >
            <ChevronRight size={18} />
          </button>
          <span className="mx-1 h-5 w-px bg-line" />
          <button
            className={arrow}
            aria-label={t('set.effects')}
            aria-expanded={effects}
            onClick={() => setEffects(!effects)}
          >
            <SlidersHorizontal size={16} />
          </button>
          <Button
            variant="primary"
            className="rounded-full max-sm:px-3"
            disabled={state !== 'ready'}
            onClick={apply}
          >
            <Check size={15} className="max-sm:hidden" />
            {t('wall.apply')}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
