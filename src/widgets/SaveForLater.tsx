import { Bookmark, BookmarkCheck } from 'lucide-react';
import { t } from '@/i18n';
import { projectLinks, type ProjectLink } from '@/lib/projects';
import { cn } from '@/lib/utils';
import { useData } from '@/store/data';
import { saveForLater, removeReading } from '@/store/reading';

export function SaveForLater({ url, title }: ProjectLink) {
  const link = projectLinks([{ url, title }])[0];
  const saved = useData((s) => s.reading.some((item) => item.url === link?.url));
  if (!link) return null;
  const label = t(saved ? 'reading.remove' : 'reading.save');
  return (
    <button
      aria-label={label}
      title={label}
      aria-pressed={saved}
      onClick={() => (saved ? removeReading(link.url) : saveForLater([link]))}
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-lg transition-colors hover:bg-accent-soft hover:text-accent',
        saved ? 'text-accent' : 'text-muted',
      )}
    >
      {saved ? <BookmarkCheck size={16} /> : <Bookmark size={15} />}
    </button>
  );
}
