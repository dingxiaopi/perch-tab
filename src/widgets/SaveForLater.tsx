import { Bookmark, BookmarkCheck } from 'lucide-react';
import { t } from '@/i18n';
import { projectLinks, type ProjectLink } from '@/lib/projects';
import { cn } from '@/lib/utils';
import { useData } from '@/store/data';
import { saveForLater, removeReading } from '@/store/reading';

export function SaveForLater({ url, title, compact = false }: ProjectLink & { compact?: boolean }) {
  const link = projectLinks([{ url, title }])[0];
  const saved = useData((s) => s.reading.some((item) => item.url === link?.url));
  if (!link) return null;
  const label = t(saved ? 'reading.remove' : 'reading.save');
  return (
    <button
      data-no-drag
      aria-label={label}
      title={label}
      aria-pressed={saved}
      onClick={() => (saved ? removeReading(link.url) : saveForLater([link]))}
      className={cn(
        'grid shrink-0 place-items-center rounded-lg transition-colors',
        compact
          ? 'size-6 hover:bg-[var(--w-field)]'
          : 'size-8 hover:bg-accent-soft hover:text-accent',
        compact
          ? saved
            ? 'text-amber-400'
            : 'text-[var(--w-muted)]'
          : saved
            ? 'text-accent'
            : 'text-muted',
      )}
    >
      {saved ? <BookmarkCheck size={compact ? 14 : 16} /> : <Bookmark size={compact ? 14 : 15} />}
    </button>
  );
}
