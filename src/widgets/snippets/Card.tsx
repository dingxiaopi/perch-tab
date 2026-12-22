import { Check, ClipboardList, Copy, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { useCopy } from '../useCopy';
import { useWidgetConfig } from '../useWidgetConfig';
import { snippetName, snippetsConfig, type Snippet } from './data';
import { t } from './messages';

const GLASS =
  'radial-gradient(ellipse at 100% 0%, #7f6fd4b8, transparent 65%), linear-gradient(150deg, #2f2760f0, #171433f4)';

const samples = (): Snippet[] =>
  (['sample1', 'sample2', 'sample3', 'sample4'] as const).map((key) => ({
    id: key,
    label: t(key),
    text: t(`${key}Text`),
  }));

export default function SnippetsCard({ id, cols, preview }: WidgetProps) {
  const [config] = useWidgetConfig(snippetsConfig, id);
  const { copied, copy } = useCopy();
  const items = preview ? samples() : config.items;

  if (!items.length)
    return (
      <WidgetShell
        glass={GLASS}
        className="flex flex-col items-center justify-center gap-2 p-3 text-center"
      >
        <span className="grid size-10 place-items-center rounded-full bg-[var(--w-field)]">
          <Plus size={20} aria-hidden />
        </span>
        <span className="text-[12px] text-[var(--w-muted)]">{t('empty')}</span>
      </WidgetShell>
    );

  return (
    <WidgetShell glass={GLASS} className="flex flex-col">
      <div className="flex shrink-0 items-center gap-1.5 px-3.5 pb-1 pt-2.5 text-[13px] font-semibold">
        <ClipboardList size={14} className="shrink-0 text-[#cbbcff]" aria-hidden />
        <span className="truncate">{t('name')}</span>
      </div>
      <ul
        data-scroll
        className="scroll-none min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2"
      >
        {items.map((item) => {
          const name = snippetName(item);
          const done = copied === item.id;
          return (
            <li key={item.id}>
              <button
                data-no-drag
                aria-label={t('copy', { name })}
                title={item.text.slice(0, 300)}
                onClick={() => !preview && void copy(item.text, item.id)}
                className="group/copy flex h-[27px] w-full min-w-0 items-center gap-2 rounded-lg px-1.5 text-left text-[12.5px] hover:bg-[var(--w-field)]"
              >
                <span className={cn('truncate', cols >= 4 ? 'max-w-[45%] shrink-0' : 'flex-1')}>
                  {name}
                </span>
                {cols >= 4 && (
                  <span className="min-w-0 flex-1 truncate text-[11.5px] text-[var(--w-muted)]">
                    {item.label && item.text}
                  </span>
                )}
                {done ? (
                  <Check
                    size={13}
                    strokeWidth={3}
                    className="shrink-0 text-[#7fe0a8]"
                    aria-hidden
                  />
                ) : (
                  <Copy
                    size={12}
                    className="shrink-0 text-[var(--w-faint)] group-hover/copy:text-[var(--w-fg)]"
                    aria-hidden
                  />
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <span role="status" className="sr-only">
        {copied && t('copied')}
      </span>
    </WidgetShell>
  );
}
