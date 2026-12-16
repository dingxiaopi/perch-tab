import { Star } from 'lucide-react';
import { t } from '@/i18n';
import { cn } from '@/lib/utils';
import { useSettings } from '@/store/settings';

export function Favorite({ id, name }: { id: string; name: string }) {
  const saved = useSettings((s) => s.favorites.includes(id));
  const label = t(saved ? 'batch.unstar' : 'batch.star', { name });
  return (
    <button
      aria-pressed={saved}
      aria-label={label}
      title={label}
      onClick={() => {
        const { set, favorites } = useSettings.getState();
        set('favorites', saved ? favorites.filter((x) => x !== id) : [id, ...favorites]);
      }}
      className={cn(
        'grid size-7 shrink-0 place-items-center rounded-lg transition hover:bg-hover active:scale-90',
        saved ? 'text-amber-500' : 'text-faint hover:text-amber-500',
      )}
    >
      <Star size={15} fill={saved ? 'currentColor' : 'none'} strokeWidth={1.8} />
    </button>
  );
}

export function SavedColors({
  value,
  onChange,
}: {
  value?: string;
  onChange: (color: string) => void;
}) {
  const colors = useSettings((s) => s.iconColors);
  if (!colors.length) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2.5">
      <span className="text-xs text-muted">{t('batch.savedColors')}</span>
      {colors.map((color) => (
        <button
          key={color}
          style={{ background: color }}
          aria-label={t('batch.applyColor', { color })}
          title={color}
          aria-pressed={value === color}
          onClick={() => onChange(color)}
          className={cn(
            'size-5 rounded-full shadow-[inset_0_0_0_1px_#0002] transition hover:scale-110',
            value === color && 'ring-2 ring-accent ring-offset-2 ring-offset-panel-solid',
          )}
        />
      ))}
    </div>
  );
}

export function SaveColor({ color }: { color: string }) {
  const colors = useSettings((s) => s.iconColors);
  const saved = colors.includes(color);
  if (!/^#[a-f0-9]{6}$/i.test(color)) return null;
  return (
    <button
      className="inline-flex items-center gap-1 text-xs text-muted hover:text-fg"
      aria-pressed={saved}
      onClick={() =>
        useSettings
          .getState()
          .set('iconColors', saved ? colors.filter((x) => x !== color) : [color, ...colors])
      }
    >
      <Star size={13} className={saved ? 'fill-amber-500 text-amber-500' : ''} />
      {t(saved ? 'batch.uncolor' : 'batch.color')}
    </button>
  );
}
