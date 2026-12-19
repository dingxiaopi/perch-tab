import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, m as motion } from 'motion/react';
import { Copy, RefreshCw } from 'lucide-react';
import { readStale, writeCache } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { useUI } from '@/store/ui';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';
import { getLang, t } from '@/i18n';

interface Q {
  text: string;
  from?: string;
  who?: string;
}

const LOCAL: Q[] = [
  { text: '生活不是等待风暴过去，而是学会在雨中跳舞。', who: '佚名' },
  { text: '世界上只有一种英雄主义，就是看清生活的真相之后依然热爱生活。', who: '罗曼·罗兰' },
  { text: '人生如逆旅，我亦是行人。', who: '苏轼', from: '临江仙' },
  { text: '凡是过往，皆为序章。', who: '莎士比亚', from: '暴风雨' },
  { text: '慢慢来，比较快。', who: '佚名' },
  { text: '山中何事？松花酿酒，春水煎茶。', who: '张可久' },
  {
    text: '你要搞清楚自己人生的剧本，不是你父母的续集，不是你子女的前传，更不是你朋友的外篇。',
    who: '尼采',
  },
  { text: '保持热爱，奔赴山海。', who: '佚名' },
  { text: '知足且上进，温柔而坚定。', who: '佚名' },
  { text: '路漫漫其修远兮，吾将上下而求索。', who: '屈原', from: '离骚' },
];

/** 英文模式：一言是中文服务，改用本地的公版名言，不发网络请求 */
const LOCAL_EN: Q[] = [
  { text: 'The best way out is always through.', who: 'Robert Frost' },
  { text: 'Well done is better than well said.', who: 'Benjamin Franklin' },
  { text: 'Simplicity is the ultimate sophistication.', who: 'Leonardo da Vinci' },
  { text: 'It always seems impossible until it is done.', who: 'Nelson Mandela' },
  { text: 'Nothing will work unless you do.', who: 'Maya Angelou' },
  { text: 'What we think, we become.', who: 'Buddha' },
  { text: 'Not all those who wander are lost.', who: 'J. R. R. Tolkien' },
  {
    text: 'Dwell on the beauty of life. Watch the stars, and see yourself running with them.',
    who: 'Marcus Aurelius',
  },
  { text: 'Be curious, not judgmental.', who: 'Walt Whitman' },
  { text: 'Little by little, one travels far.', who: 'J. R. R. Tolkien' },
  { text: 'Act as if what you do makes a difference. It does.', who: 'William James' },
  { text: 'The journey of a thousand miles begins with one step.', who: 'Lao Tzu' },
];

const zhMode = () => getLang() === 'zh';
const pool = () => (zhMode() ? LOCAL : LOCAL_EN);
const KEY_ZH = 'lifetab:quote';

export default function QuoteWidget({ cols, id }: WidgetProps) {
  const [q, setQ] = useState<Q>(() =>
    zhMode()
      ? (readStale<Q>(KEY_ZH) ?? LOCAL[0]!)
      : LOCAL_EN[Math.floor(Math.random() * LOCAL_EN.length)]!,
  );
  const [loading, setLoading] = useState(false);
  const wide = cols >= 4;

  const refresh = useCallback(async () => {
    const pickLocal = () =>
      setQ((cur) => {
        const rest = pool().filter((x) => x.text !== cur.text);
        return rest[Math.floor(Math.random() * rest.length)]!;
      });
    if (!zhMode()) return pickLocal();
    setLoading(true);
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4000);
      const r = await fetch('https://v1.hitokoto.cn/?c=d&c=i&c=k&c=h&max_length=40', {
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      const d = (await r.json()) as { hitokoto: string; from?: string; from_who?: string | null };
      const next = { text: d.hitokoto, from: d.from, who: d.from_who ?? undefined };
      setQ(next);
      writeCache(KEY_ZH, next);
    } catch {
      pickLocal();
    } finally {
      setLoading(false);
    }
  }, []);

  // 每次打开新标签页换一句（预览不请求）
  useEffect(() => {
    if (!id.startsWith('preview-') && zhMode()) void refresh();
  }, [refresh, id]);

  const by = [q.who, q.from && (zhMode() ? `《${q.from}》` : q.from)].filter(Boolean).join(' ');
  const dash = zhMode() ? '——' : '—';

  return (
    <WidgetShell
      className={cn(
        'quote-card group flex flex-col justify-center',
        wide ? 'px-6 pb-4' : 'px-4 pb-4',
      )}
    >
      <div
        aria-hidden
        className={cn(
          'quote-landscape pointer-events-none absolute inset-x-0 bottom-0',
          wide ? 'h-[54px]' : 'h-[34px]',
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
      <AnimatePresence mode="wait">
        <motion.div
          key={q.text}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.3 }}
          className="relative"
        >
          <p
            className={cn(
              'font-[Songti_SC,STSong,"Noto_Serif_SC",serif] font-medium leading-[1.5] tracking-wide text-balance',
              wide ? 'line-clamp-3 text-[17px]' : 'line-clamp-4 text-[14px]',
            )}
          >
            {q.text}
          </p>
          {by && (
            <p className="mt-1.5 truncate text-right text-[12px] opacity-95">
              {dash} {by}
            </p>
          )}
        </motion.div>
      </AnimatePresence>
      <div className="absolute right-2.5 top-2.5 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
        <button
          data-no-drag
          aria-label={t('quote.copy')}
          onClick={() => {
            void navigator.clipboard?.writeText(`${q.text}${by ? ` ${dash} ${by}` : ''}`);
            useUI.getState().toast(t('common.copied'));
          }}
          className="flex size-7 items-center justify-center rounded-full bg-[var(--w-field)] text-[var(--w-fg)] backdrop-blur-xl hover:bg-[var(--w-line)]"
        >
          <Copy size={12} />
        </button>
        <button
          data-no-drag
          aria-label={t('quote.next')}
          onClick={() => void refresh()}
          className="flex size-7 items-center justify-center rounded-full bg-[var(--w-field)] text-[var(--w-fg)] backdrop-blur-xl hover:bg-[var(--w-line)]"
        >
          <RefreshCw size={12} className={cn(loading && 'animate-spin')} />
        </button>
      </div>
    </WidgetShell>
  );
}
