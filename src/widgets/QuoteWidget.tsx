import { m as motion } from 'motion/react';
import { Copy, RefreshCw, Heart } from 'lucide-react';
import { cn } from '@/lib/utils';
import { t } from '@/i18n';
import { useData } from '@/store/data';
import { byline, copyQuote, useQuote } from '@/lib/quotes';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';

export function QuoteLandscape({ wide, panel = false }: { wide: boolean; panel?: boolean }) {
  return (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none absolute inset-x-0 bottom-0',
        panel ? 'opacity-100' : 'quote-landscape',
        panel ? 'h-[76px]' : wide ? 'h-[54px]' : 'h-[34px]',
      )}
    >
      <svg viewBox="0 0 342 54" preserveAspectRatio="none" className="absolute size-full">
        <path
          fill="#203e59"
          opacity=".36"
          d="M0 19l24 4 19 6 24-5 9 4 30-4 43 10 22-6 26 5 59-11 14 3 29-8 43 3v34H0Z"
        />
        <path
          fill="#183851"
          opacity=".53"
          d="M0 21l43 14 25-5 12 4 37 7 44-3 37 5 20-6 21 2 48-13 19 2 36-13v39H0Z"
        />
        <path fill="#112b44" opacity=".86" d="M0 30q36 2 71 11t91 8q68-6 97-8t83-16v29H0Z" />
      </svg>
      <svg viewBox="0 0 100 54" className="absolute bottom-0 left-0 h-full">
        <circle cx="42" cy="26" r="11" fill="#ffe1a0" className="drop-shadow-[0_0_9px_#ffb563]" />
        <path d="M0 22q30 7 53 16t47 13v3H0Z" fill="#142e46" />
        <path
          d="M62 17q4-1 6 2 2-5 7-5m2-6q3-1 5 2 2-4 6-4"
          fill="none"
          stroke="#102b44"
          strokeLinecap="round"
          strokeWidth="1.3"
        />
      </svg>
    </div>
  );
}

export default function QuoteWidget({ cols, id, preview }: WidgetProps) {
  const wide = cols >= 4;
  const { q, next } = useQuote(id, preview);
  const by = byline(q);
  const saved = useData((s) => s.savedQuotes.some((entry) => entry.text === q.text));
  const label = t(saved ? 'quote.remove' : 'quote.save');
  const style =
    'flex size-6 items-center justify-center rounded-full bg-[var(--w-field)] backdrop-blur-xl hover:bg-[var(--w-line)] transition-colors';
  return (
    <WidgetShell
      className={cn(
        'quote-card group flex flex-col justify-center',
        wide ? 'px-6 pb-2' : 'px-3 pb-1',
      )}
    >
      <QuoteLandscape wide={wide} />

      <motion.div
        key={q.text}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="relative transition-transform group-hover:translate-y-2.5 group-focus-within:translate-y-2.5 [@media(hover:none)]:translate-y-2.5 motion-reduce:transition-none"
      >
        <p
          className={cn(
            'font-[Songti_SC,STSong,"Noto_Serif_SC",serif] font-medium leading-[1.5] tracking-wide text-balance',
            wide ? 'line-clamp-3 text-[17px]' : 'line-clamp-4 text-[13px]',
          )}
        >
          {q.text}
        </p>
        {by && <p className="mt-1.5 truncate text-right text-[12px] opacity-95">{by}</p>}
      </motion.div>

      <div className="absolute right-2 top-1.5 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
        <button
          data-no-drag
          className={cn(style, saved && 'text-rose-400')}
          aria-label={label}
          aria-pressed={saved}
          title={label}
          onClick={() => useData.getState().toggleQuote(q)}
        >
          <Heart size={13} fill={saved ? 'currentColor' : 'none'} />
        </button>
        <button
          data-no-drag
          className={style}
          aria-label={t('quote.copy')}
          title={t('quote.copy')}
          onClick={() => void copyQuote(q)}
        >
          <Copy size={12} />
        </button>
        <button
          data-no-drag
          className={style}
          aria-label={t('quote.next')}
          title={t('quote.next')}
          onClick={next}
        >
          <RefreshCw size={12} />
        </button>
      </div>
    </WidgetShell>
  );
}
