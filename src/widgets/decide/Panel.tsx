import { useState } from 'react';
import { Dices } from 'lucide-react';
import { Button, TextInput } from '@/components/ui/controls';
import { t as common } from '@/i18n';
import { useUI } from '@/store/ui';
import type { PanelProps } from '../define';
import { MAX_TITLE, preset, PRESETS, splitItems, type Decide } from './data';
import { t } from './messages';
import { useDecide } from './useDecide';

export default function DecidePanel({ id }: PanelProps) {
  const { config, set, roll, rolling } = useDecide(id);
  // 输入时保留空行和末尾换行，保存的是整理后的选项
  const [text, setText] = useState(() => config.items.join('\n'));
  const shown = rolling ?? config.last;
  const use = (next: Decide) => {
    const before = config;
    set(next);
    setText(next.items.join('\n'));
    useUI.getState().toast(t('replaced', { title: next.title }), {
      label: common('common.undo'),
      run: () => {
        set(before);
        setText(before.items.join('\n'));
      },
    });
  };
  return (
    <div className="scroll-thin flex min-h-0 flex-col gap-4 overflow-y-auto px-6 pb-6">
      <div className="flex items-center gap-3 rounded-2xl bg-soft p-4">
        <span
          aria-live={rolling === undefined ? 'polite' : 'off'}
          className="min-w-0 flex-1 text-[20px] font-semibold [overflow-wrap:anywhere]"
        >
          {shown ?? t(config.items.length < 2 ? 'few' : 'ready')}
        </span>
        <Button
          variant="primary"
          disabled={config.items.length < 2 || rolling !== undefined}
          onClick={roll}
        >
          <Dices size={15} />
          {t(rolling !== undefined ? 'choosing' : shown ? 'again' : 'pick')}
        </Button>
      </div>
      <label className="flex flex-col gap-1.5 text-[12.5px] text-muted">
        {t('question')}
        <TextInput
          value={config.title}
          maxLength={MAX_TITLE}
          onChange={(e) => set((prev) => ({ ...prev, title: e.target.value }))}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-[12.5px] text-muted">
        {t('items')}
        <textarea
          rows={8}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            const items = splitItems(e.target.value);
            set(({ last, ...prev }) => ({
              ...prev,
              items,
              ...(last && items.includes(last) && { last }),
            }));
          }}
          className="block w-full resize-y rounded-[12px] bg-field px-3 py-2.5 text-[13.5px] leading-relaxed text-fg outline-none focus:ring-2 focus:ring-accent/40"
        />
        <span className="text-[11.5px]">{t('itemsHint', { n: config.items.length })}</span>
      </label>
      <div className="flex flex-col gap-1.5">
        <span className="text-[12.5px] text-muted">{t('presets')}</span>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((key) => (
            <Button key={key} size="sm" onClick={() => use(preset(key))}>
              {t(key)}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}
