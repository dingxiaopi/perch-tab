import { Check, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { useCopy } from '../useCopy';
import { useWidgetConfig } from '../useWidgetConfig';
import { MAX_TEXT, setText, textConfig, useText } from './data';
import { t } from './messages';
import { OPS, type Op } from './transform';
import { errorText, useResult } from './useResult';

const GLASS =
  'radial-gradient(ellipse at 0% 0%, #4fc3cfa0, transparent 60%), linear-gradient(140deg, #14677cf0, #123a5cf4)';
/** 卡片上最多显示的字数，完整内容在详情里看，复制不受影响 */
const SHOWN = 2000;

export default function TextCard({ id, cols, preview }: WidgetProps) {
  const [config, set] = useWidgetConfig(textConfig, id);
  const live = useText((s) => s.text);
  const op: Op = preview ? 'format' : config.op;
  const text = preview ? '{"name":"Perch","tags":["tab"]}' : live;
  const result = useResult(op, text);
  const { copied, copy } = useCopy();
  const wide = cols >= 4;
  const output = result && 'text' in result ? result.text : undefined;
  const pane = 'relative min-h-0 min-w-0 overflow-hidden rounded-[14px]';
  return (
    <WidgetShell glass={GLASS} className="flex flex-col gap-1.5 p-2.5">
      <select
        data-no-drag
        aria-label={t('tool')}
        value={op}
        disabled={preview}
        onChange={(e) => set({ op: e.target.value as Op })}
        className="h-[24px] w-full shrink-0 truncate rounded-full bg-[var(--w-field)] px-2.5 py-0 text-[11.5px] font-medium outline-none hover:bg-[var(--w-line)] [&>option]:text-black"
      >
        {OPS.map((x) => (
          <option key={x} value={x}>
            {t(x)}
          </option>
        ))}
      </select>
      <div className={cn('flex min-h-0 flex-1', wide ? 'gap-2' : 'flex-col gap-1.5')}>
        <div
          className={cn(
            pane,
            'bg-[var(--w-field)] ring-[var(--w-muted)] focus-within:ring-1',
            // 小卡片的输入只留一行，把位置让给结果；时间戳很短，也不需要一半宽度
            !wide ? 'h-[29px] shrink-0' : op === 'time' ? 'flex-[2]' : 'flex-1',
          )}
        >
          <textarea
            data-no-drag
            value={text}
            readOnly={preview}
            onChange={(e) => setText(e.target.value)}
            maxLength={MAX_TEXT}
            spellCheck={false}
            placeholder={t(op === 'time' && wide ? 'inputTime' : 'input')}
            aria-label={t('input')}
            className={cn(
              'scroll-none size-full resize-none bg-transparent px-2.5 py-1.5 text-[12px] leading-[17px] outline-none placeholder:text-[var(--w-muted)]',
              wide ? 'break-all' : 'whitespace-pre',
            )}
          />
        </div>
        <div
          role="group"
          aria-label={t('result')}
          className={cn(
            pane,
            'border border-[var(--w-line)]',
            wide && op === 'time' ? 'flex-[3]' : 'flex-1',
          )}
        >
          {output !== undefined ? (
            <>
              <pre
                data-scroll
                className="scroll-none size-full overflow-auto whitespace-pre-wrap break-all px-2.5 py-1.5 pr-7 font-mono text-[11px] leading-[16px]"
              >
                {output.slice(0, SHOWN)}
                {output.length > SHOWN && '…'}
              </pre>
              <button
                data-no-drag
                aria-label={t('copy')}
                title={t('copy')}
                onClick={() => !preview && void copy(output)}
                className="absolute bottom-1.5 right-1.5 grid size-[22px] place-items-center rounded-full bg-[#1d5a72] hover:brightness-125"
              >
                {copied ? <Check size={12} strokeWidth={3} /> : <Copy size={11} />}
              </button>
            </>
          ) : result && 'rows' in result ? (
            <ul data-scroll className="scroll-none size-full overflow-y-auto py-1">
              {result.rows.map(({ key, value }) => (
                <li key={key}>
                  <button
                    data-no-drag
                    aria-label={t('copyRow', { name: t(key) })}
                    title={value}
                    onClick={() => void copy(value, key)}
                    className={cn(
                      'flex h-[21px] w-full items-center gap-2 hover:bg-[var(--w-field)]',
                      wide ? 'px-2.5 text-[11.5px]' : 'px-2 text-[10.5px]',
                    )}
                  >
                    {/* 日期本身看得懂，不加名称才放得下 */}
                    {(op === 'count' || (wide && key !== 'local' && key !== 'utc')) && (
                      <span className="min-w-0 shrink truncate text-[var(--w-muted)]">
                        {t(key)}
                      </span>
                    )}
                    <span data-value className="ml-auto truncate font-medium tabular-nums">
                      {copied === key ? t('copied') : value}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-2.5 py-1.5 text-[11.5px] leading-[17px] text-[var(--w-muted)]">
              {result && 'error' in result ? errorText(result) : t('result')}
            </p>
          )}
        </div>
      </div>
    </WidgetShell>
  );
}
