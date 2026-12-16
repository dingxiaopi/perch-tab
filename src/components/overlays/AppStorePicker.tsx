/** 编辑图标时：从 App Store 搜索官方图标。 */
import { useEffect, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { TextInput } from '@/components/ui/controls';
import { t } from '@/i18n';
import { artworkAt, iconToDataUrl, searchApps, type AppResult } from '@/lib/appstore';
import { cn } from '@/lib/utils';
import { useUI } from '@/store/ui';

export function AppStorePicker({
  initial,
  onPick,
}: {
  initial: string;
  onPick: (src: string) => void;
}) {
  const [q, setQ] = useState(initial);
  const [results, setResults] = useState<AppResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [picking, setPicking] = useState<number | null>(null);

  useEffect(() => {
    if (!q.trim()) return setResults([]);
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      searchApps(q, ctrl.signal)
        .then(setResults)
        .catch(() => {
          if (!ctrl.signal.aborted) setResults([]);
        })
        .finally(() => !ctrl.signal.aborted && setLoading(false));
    }, 350);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q]);

  const pick = async (r: AppResult) => {
    setPicking(r.id);
    try {
      onPick(await iconToDataUrl(r.artwork));
    } catch {
      useUI.getState().toast(t('appstore.failed'));
    } finally {
      setPicking(null);
    }
  };

  return (
    <div className="mt-2 rounded-[12px] bg-soft p-2.5">
      <TextInput
        leading={loading ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
        placeholder={t('appstore.placeholder')}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="scroll-thin mt-2 grid max-h-[188px] grid-cols-4 gap-1 overflow-y-auto">
        {results.map((r) => (
          <button
            key={r.id}
            onClick={() => void pick(r)}
            title={`${r.name} — ${r.seller}`}
            className="flex flex-col items-center gap-1 rounded-[10px] p-1.5 hover:bg-hover"
          >
            <span className="relative size-11">
              <img
                src={artworkAt(r.artwork, 100)}
                alt=""
                loading="lazy"
                className={cn(
                  'size-full rounded-[24%] shadow-sm',
                  picking === r.id && 'opacity-40',
                )}
              />
              {picking === r.id && (
                <Loader2 size={16} className="absolute inset-0 m-auto animate-spin text-accent" />
              )}
            </span>
            <span className="w-full truncate text-center text-[11px] leading-tight">{r.name}</span>
            <span className="w-full truncate text-center text-[10px] leading-tight text-faint">
              {r.seller}
            </span>
          </button>
        ))}
        {!loading && q.trim() && !results.length && (
          <p className="col-span-4 py-4 text-center text-[12px] text-muted">
            {t('appstore.empty')}
          </p>
        )}
      </div>
      <p className="mt-1.5 px-1 text-[10.5px] text-faint">{t('appstore.note')}</p>
    </div>
  );
}
