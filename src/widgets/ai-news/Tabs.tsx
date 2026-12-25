import { cn } from '@/lib/utils';
import { BOARDS, type Board } from './data';
import { t } from './messages';

export function Tabs({
  current,
  pick,
  panel,
  stretch,
}: {
  current: Board;
  pick: (board: Board) => void;
  panel?: boolean;
  stretch?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={t('boards')}
      className={cn(
        'flex shrink-0',
        panel ? 'rounded-xl bg-hover p-1' : 'rounded-lg bg-[var(--w-soft)] p-0.5',
        stretch && 'min-w-0 flex-1',
      )}
    >
      {BOARDS.map((board) => (
        <button
          key={board}
          data-no-drag
          aria-pressed={board === current}
          onClick={() => pick(board)}
          className={cn(
            'whitespace-nowrap transition-colors',
            panel ? 'rounded-lg px-3 py-1 text-[13px]' : 'rounded-md py-0.5 text-[11px]',
            !panel && (stretch ? 'flex-1 px-0.5' : 'px-2'),
            board === current
              ? panel
                ? 'bg-card text-accent shadow-sm'
                : 'bg-[var(--w-field)] font-semibold'
              : panel
                ? 'text-muted hover:text-fg'
                : 'text-[var(--w-muted)] hover:bg-[var(--w-soft)]',
          )}
        >
          {t(board)}
        </button>
      ))}
    </div>
  );
}
