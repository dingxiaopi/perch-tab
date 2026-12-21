import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { SITE_LIBRARY, siteName } from '@/data/sites';
import { TextInput } from '@/components/ui/controls';
import { perchIcon } from '@/lib/perchIcons';
import { t } from '@/i18n';

export function LocalIconPicker({ onPick }: { onPick: (src: string) => void }) {
  const [q, setQ] = useState('');
  // 首次打开面板时才生成整套预览，桌面只生成可见网站的图标。
  const icons = useMemo(
    () =>
      SITE_LIBRARY.flatMap((site) => {
        const src = perchIcon(site.name);
        return src ? [{ ...site, src }] : [];
      }),
    [],
  );
  const query = q.trim().toLowerCase();
  const results = icons.filter((s) =>
    [siteName(s), s.name, s.slug, s.url].some((v) => v?.toLowerCase().includes(query)),
  );
  return (
    <div className="mt-2 rounded-xl bg-soft p-2.5 text-fg">
      <TextInput
        leading={<Search size={14} />}
        placeholder={t('iconLibrary.search')}
        aria-label={t('iconLibrary.search')}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            if (results[0] && !e.nativeEvent.isComposing) onPick(results[0].src);
          }
        }}
      />
      <div className="scroll-thin mt-2 grid max-h-[188px] grid-cols-4 gap-1 overflow-y-auto">
        {results.map((s) => (
          <button
            type="button"
            key={s.url}
            title={siteName(s)}
            className="flex min-w-0 flex-col items-center gap-1 rounded-xl p-2 hover:bg-hover"
            onClick={() => onPick(s.src)}
          >
            <img alt="" loading="lazy" className="size-10 rounded-xl" src={s.src} />
            <span className="w-full truncate text-[11px]">{siteName(s)}</span>
          </button>
        ))}
        {!results.length && (
          <p className="col-span-full py-4 text-center text-xs text-muted">
            {t('iconLibrary.empty')}
          </p>
        )}
      </div>
    </div>
  );
}
