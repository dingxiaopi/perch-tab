import { Delete } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fromKeyboard, pressKey, useCalculator } from './data';
import { t } from './messages';

const SMALL = '789÷456×123-0.=+';
const FULL = 'C()÷789×456-123+0.%=';

/** 算式和按键。full 多一行：清空、括号和百分比 */
export function Keypad({
  full,
  large,
  preview,
}: {
  full?: boolean;
  large?: boolean;
  preview?: boolean;
}) {
  const live = useCalculator();
  const { expr, error, done, history } = preview
    ? { expr: '384', error: false, done: true, history: [{ expr: '128×3', result: '384' }] }
    : live;
  const label: Record<string, string> = { C: t('clear'), '=': t('equals') };
  const press = (key: string) => !preview && pressKey(key);
  const last = done && history[0]?.result === expr ? history[0].expr + ' =' : '';
  // 数字变长时缩小，尽量完整显示
  const long = expr.length > (full && !large ? 8 : large ? 14 : 9);
  return (
    <div
      className={cn('flex size-full flex-col', large ? 'gap-3' : 'gap-1.5')}
      onKeyDown={(e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        const key = fromKeyboard(e.key);
        if (!key) return;
        // 「/」是除号，不要触发全局搜索
        e.preventDefault();
        e.stopPropagation();
        press(key);
      }}
    >
      <div
        className={cn(
          'flex shrink-0 items-end gap-1',
          large ? 'rounded-2xl bg-card px-4 py-3' : full ? 'h-[62px] px-1.5 pb-1' : 'h-[30px] px-1',
        )}
      >
        <button
          data-no-drag
          aria-label={t('back')}
          title={t('back')}
          onClick={() => press('⌫')}
          className={cn(
            '-ml-1 grid shrink-0 place-items-center rounded-full opacity-55 transition-opacity hover:opacity-100',
            large ? 'size-9' : 'size-6',
          )}
        >
          <Delete size={large ? 19 : 14} aria-hidden />
        </button>
        <div className="flex min-w-0 flex-1 flex-col items-end">
          {(large || full) && (
            <span
              className={cn(
                'max-w-full truncate tabular-nums opacity-60',
                large ? 'h-5 text-[13px]' : 'h-4 text-[11px]',
              )}
            >
              {last}
            </span>
          )}
          <output
            aria-label={t('display')}
            // 放不下时省略开头，始终看得到末尾
            dir="rtl"
            className={cn(
              'max-w-full truncate font-display font-medium tabular-nums tracking-tight',
              large
                ? long
                  ? 'text-[24px] leading-10'
                  : 'text-[34px] leading-10'
                : full
                  ? long
                    ? 'text-[17px] leading-8'
                    : 'text-[27px] leading-8'
                  : long
                    ? 'text-[14px] leading-7'
                    : 'text-[22px] leading-7',
              error && 'text-[#ff7a6e]',
            )}
          >
            <bdi dir="ltr">{expr.replaceAll('-', '−') || '0'}</bdi>
          </output>
        </div>
        {error && (
          <span role="alert" className="sr-only">
            {t('error')}
          </span>
        )}
      </div>
      <div
        className={cn(
          'grid min-h-0 flex-1 auto-rows-fr grid-cols-4',
          large ? 'gap-2' : 'gap-[5px]',
        )}
      >
        {[...(full ? FULL : SMALL)].map((key) => (
          <button
            key={key}
            data-no-drag
            aria-label={label[key] ?? key}
            onClick={() => press(key)}
            className={cn(
              'min-h-0 rounded-full font-medium tabular-nums transition active:scale-90',
              large ? 'h-12 text-[19px]' : full ? 'text-[15px]' : 'text-[13.5px] leading-none',
              key === '='
                ? 'bg-linear-to-b from-[#ffad42] to-[#f58a1f] text-white shadow-[0_3px_10px_-3px_#f58a1f] hover:brightness-110'
                : /[÷×\-+]/.test(key)
                  ? large
                    ? 'bg-[#f58a1f]/15 text-[#c96a0a] hover:bg-[#f58a1f]/28 dark:text-[#ffb35c]'
                    : 'bg-[#f58a1f]/30 hover:bg-[#f58a1f]/45'
                  : /[C()%]/.test(key)
                    ? large
                      ? 'bg-field text-muted hover:bg-hover'
                      : 'bg-[var(--w-line)] hover:brightness-125'
                    : large
                      ? 'bg-card hover:bg-hover'
                      : 'bg-[var(--w-field)] hover:bg-[var(--w-line)]',
            )}
          >
            {key === '-' ? '−' : key}
          </button>
        ))}
      </div>
    </div>
  );
}
