import { ChevronLeft, ChevronRight, Copy, Heart } from 'lucide-react';
import { t } from '@/i18n';
import { byline, copyQuote, useQuote } from '@/lib/quotes';
import { cn } from '@/lib/utils';
import { useData } from '@/store/data';
import { QuoteLandscape } from '../QuoteWidget';
import type { PanelProps } from '../registry';

export default function QuotePanel({ id }: PanelProps) {
  const { q, next, previous, canGoBack, show } = useQuote(id);
  const saved = useData((s) => s.savedQuotes);
  const toggle = useData((s) => s.toggleQuote);
  const liked = saved.some((entry) => entry.text === q.text);
  const favoriteLabel = t(liked ? 'quote.remove' : 'quote.save');
  const action =
    'grid size-9 place-items-center rounded-full bg-field transition-colors hover:bg-hover disabled:opacity-40';
  return (
    <div className="scroll-thin min-h-0 overflow-y-auto px-5 pb-5 max-sm:px-3">
      <figure className="relative flex min-h-52 flex-col justify-center overflow-hidden rounded-[18px] bg-linear-to-br from-[#193958] via-[#486781] to-[#df9d7d] px-7 pt-7 pb-14 text-white max-sm:px-5">
        <QuoteLandscape wide panel />
        <blockquote
          className="relative text-center font-[Songti_SC,STSong,serif] text-[21px] leading-relaxed tracking-wide text-balance [overflow-wrap:anywhere] max-sm:text-[18px]"
          aria-live="polite"
        >
          {q.text}
        </blockquote>
        {byline(q) && (
          <figcaption className="relative mt-3 text-center text-[13px] text-white/90 [overflow-wrap:anywhere]">
            {byline(q)}
          </figcaption>
        )}
      </figure>
      <div className="my-3 flex items-center gap-2">
        <button
          className={action}
          aria-label={t('quote.previous')}
          title={t('quote.previous')}
          onClick={previous}
          disabled={!canGoBack}
        >
          <ChevronLeft size={17} />
        </button>
        <button
          className="flex h-9 items-center gap-1 rounded-full bg-accent-soft pl-4 pr-3 text-[13px] font-medium text-accent hover:bg-hover disabled:opacity-50"
          onClick={next}
        >
          {t('quote.next')}
          <ChevronRight size={14} />
        </button>
        <button
          className={cn(action, 'ml-auto')}
          title={t('quote.copy')}
          aria-label={t('quote.copy')}
          onClick={() => void copyQuote(q)}
        >
          <Copy size={15} />
        </button>
        <button
          className={cn(
            action,
            'hover:text-rose-500 aria-pressed:bg-rose-400/15 aria-pressed:text-rose-500',
          )}
          aria-label={favoriteLabel}
          title={favoriteLabel}
          aria-pressed={liked}
          onClick={() => toggle(q)}
        >
          <Heart size={17} fill={liked ? 'currentColor' : 'none'} />
        </button>
      </div>
      <h3 className="mb-2 mt-5 flex items-center gap-2 text-sm font-semibold">
        {t('quote.saved')}
        <span className="text-xs font-medium text-muted tabular-nums">{saved.length}</span>
      </h3>
      {saved.length === 0 ? (
        <p className="rounded-2xl bg-soft px-3 py-6 text-center text-[13px] text-muted">
          {t('quote.empty')}
        </p>
      ) : (
        <ul className="scroll-thin max-h-[28vh] divide-y divide-line overflow-y-auto rounded-2xl bg-card px-2">
          {saved.map((entry) => (
            <li key={entry.text} className="flex items-center gap-2">
              <button
                onClick={() => show(entry)}
                aria-current={entry.text === q.text}
                className="min-w-0 flex-1 rounded-xl px-2 py-3 text-left hover:bg-hover aria-current:text-accent"
              >
                <span className="line-clamp-2 text-[14px] [overflow-wrap:anywhere]">
                  {entry.text}
                </span>
                {byline(entry) && (
                  <span className="mt-1 block truncate text-xs text-muted">{byline(entry)}</span>
                )}
              </button>
              <button
                onClick={() => toggle(entry)}
                title={t('quote.remove')}
                aria-label={t('quote.remove') + ' ' + entry.text}
                className="grid size-8 shrink-0 place-items-center rounded-full text-rose-400 hover:bg-rose-400/10"
              >
                <Heart size={15} fill="currentColor" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
