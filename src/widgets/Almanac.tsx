import { lunarInfo, lunarLib } from '@/lib/date';
import { useLunarReady, useNow } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';

export default function Almanac({ cols }: WidgetProps) {
  useLunarReady();
  const now = useNow(60000);
  const lib = lunarLib();
  const info = lunarInfo(now);
  if (!lib || !info.monthDay) return <WidgetShell />;
  const lunar = lib.Solar.fromYmd(now.getFullYear(), now.getMonth() + 1, now.getDate()).getLunar();
  const wide = cols >= 4;
  return (
    <WidgetShell
      plain
      className={cn(
        'almanac flex p-[15px]',
        wide ? 'items-stretch gap-4' : 'flex-col justify-between',
      )}
    >
      <div aria-hidden className="grain pointer-events-none absolute inset-0" />
      <svg
        aria-hidden
        viewBox="0 0 180 55"
        className="pointer-events-none absolute right-0 bottom-0 w-[180px] opacity-[0.19]"
        fill="currentColor"
      >
        <circle cx="149" cy="22" r="14" fill="var(--seal)" />
        <path
          opacity=".55"
          d="M0 52Q24 45 37 37T60 33L72 30L85 31Q100 25 112 16L128 23L136 21L152 29L180 8V55H0Z"
        />
        <path d="M21 55Q31 52 56 51L75 43L87 45L102 38L108 39L118 35L126 36L148 24L153 25L167 16L180 21V55Z" />
        <path d="M94 55L118 50L133 43L153 39L172 28L180 30V55Z" />
      </svg>
      <div className={cn('relative flex flex-col', wide && 'w-[128px] justify-center')}>
        <div className="flex items-center justify-between">
          <span
            className={cn(
              'font-[Songti_SC,STSong,serif] font-bold leading-tight',
              info.monthDay.length > 4 ? 'text-[19px]' : 'text-[23px]',
            )}
          >
            {info.monthDay}
          </span>
          <span className="rounded-[4px] border border-current px-[3px] py-1 font-[Songti_SC,STSong,serif] text-[11px] font-semibold leading-none text-[var(--seal)] [writing-mode:vertical-rl]">
            {info.jieqi || info.zodiac + '年'}
          </span>
        </div>
        <p className="mt-1 whitespace-nowrap text-[11px] tracking-wide opacity-85">
          {info.ganzhiYear}年 {info.ganzhiMonth}月 {info.ganzhiDay}日
        </p>
        {wide && (
          <div className="mt-3 space-y-1 text-[11.5px]">
            <p>
              冲{lunar.getDayChongDesc()} · 煞{lunar.getDaySha()}
            </p>
            <p>
              财神{lunar.getDayPositionCaiDesc()} · 喜神{lunar.getDayPositionXiDesc()}
            </p>
          </div>
        )}
      </div>
      <div
        className={cn(
          'relative flex min-w-0 flex-col justify-center border-[currentColor]/15',
          wide ? 'flex-1 gap-3 border-l pl-4' : 'gap-2.5 border-t pt-2.5',
        )}
      >
        <Line label="宜" items={info.yi} wide={wide} />
        <Line label="忌" items={info.ji} wide={wide} />
      </div>
    </WidgetShell>
  );
}

// 按整项排版，保留原始顺序。完整列表可在悬停提示和日历详情里查看。
function Line({ label, items, wide }: { label: string; items: string[]; wide: boolean }) {
  const lines = [''];
  for (const item of items) {
    const i = lines.length - 1;
    const next = [lines[i], item].filter(Boolean).join(' ');
    if (next.length <= (wide ? 11 : 8)) lines[i] = next;
    else if (wide && i === 0) lines.push(item);
    else break;
  }
  return (
    <div className="flex items-start gap-2" title={items.join('、')}>
      <span
        className={cn(
          'grid size-[21px] shrink-0 place-items-center rounded-[6px] font-[Songti_SC,STSong,serif] text-[13px] font-bold',
          label === '宜'
            ? 'bg-[#4d9771]/15 text-[var(--jade)]'
            : 'bg-[#cc5540]/10 text-[var(--seal)]',
        )}
      >
        {label}
      </span>
      <div className="text-[12.5px] font-medium leading-[21px]">
        {lines.map((line, i) => (
          <p className="whitespace-nowrap" key={i}>
            {line || '—'}
          </p>
        ))}
      </div>
    </div>
  );
}
