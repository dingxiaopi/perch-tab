import { useChoiceStrip } from '@/components/ui/useChoiceStrip';
import { t } from '@/i18n';
import { hotName, hotSource } from '@/lib/hot';
import { cn } from '@/lib/utils';

export function HotTabs({
  sources,
  current,
  pick,
  panel = false,
  compact = false,
}: {
  sources: string[];
  current: string;
  pick: (id: string) => void;
  panel?: boolean;
  compact?: boolean;
}) {
  const { ref, recenter } = useChoiceStrip(sources.join('|'), current);
  return (
    <div
      ref={ref}
      role="group"
      aria-label={t('hot.sources')}
      data-no-drag
      data-no-open
      data-scroll
      className="scroll-none relative flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto overscroll-x-contain"
    >
      {sources.map((id, index) => (
        <button
          key={id}
          aria-label={hotName(hotSource(id)!)}
          title={hotName(hotSource(id)!)}
          aria-pressed={id === current}
          onClick={() => (id === current ? recenter() : pick(id))}
          onKeyDown={(e) => {
            const next = {
              ArrowLeft: index - 1,
              ArrowRight: index + 1,
              Home: 0,
              End: sources.length - 1,
            }[e.key];
            if (next === undefined) return;
            e.preventDefault();
            e.stopPropagation();
            const pos = (next + sources.length) % sources.length;
            (ref.current!.children[pos] as HTMLButtonElement).focus({ preventScroll: true });
            pick(sources[pos]!);
          }}
          className={cn(
            'shrink-0 rounded-lg font-medium whitespace-nowrap outline-offset-[-2px] transition-colors',
            panel ? 'px-3 py-2 text-[13px]' : compact ? 'px-1.5 py-1 text-xs' : 'px-2 py-1 text-xs',
            id === current
              ? panel
                ? 'bg-accent-soft text-accent'
                : 'bg-[var(--w-field)] font-semibold'
              : panel
                ? 'text-muted hover:bg-hover'
                : 'text-[var(--w-muted)] hover:bg-[var(--w-soft)]',
          )}
        >
          {compact && id === 'hackernews' ? 'HN' : hotName(hotSource(id)!)}
        </button>
      ))}
    </div>
  );
}
