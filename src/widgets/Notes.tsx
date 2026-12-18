import { cn } from '@/lib/utils';
import { useData, type NoteColor } from '@/store/data';
import { Maximize2 } from 'lucide-react';
import { openWidget, type WidgetProps } from './registry';
import { WidgetShell } from './shell';
import { t } from '@/i18n';

export const PALETTE: Record<NoteColor, { bg: string; fg: string; dot: string }> = {
  yellow: { bg: 'linear-gradient(160deg,#fff7b8 0%,#ffe57a 100%)', fg: '#4a3b00', dot: '#ffd43b' },
  pink: { bg: 'linear-gradient(160deg,#ffe0ea 0%,#ffbcd0 100%)', fg: '#5a1a2e', dot: '#ff8fb1' },
  blue: { bg: 'linear-gradient(160deg,#dff0ff 0%,#b5dcff 100%)', fg: '#0f3456', dot: '#6cb6ff' },
  green: { bg: 'linear-gradient(160deg,#e2f8e4 0%,#b9ecc0 100%)', fg: '#12401c', dot: '#6fd38a' },
  purple: { bg: 'linear-gradient(160deg,#efe4ff 0%,#d6c1ff 100%)', fg: '#33195e', dot: '#b18cff' },
  paper: { bg: 'linear-gradient(160deg,#ffffff 0%,#f1f1f4 100%)', fg: '#1c1c1e', dot: '#d9d9de' },
};

export default function Notes({ id, preview }: WidgetProps) {
  const note = useData((s) => s.notes[id]);
  const color = note?.color ?? 'yellow';
  const p = PALETTE[color];
  const text = note?.text ?? '';

  return (
    <WidgetShell plain className="group flex flex-col" style={{ background: p.bg, color: p.fg }}>
      <div className="pointer-events-none absolute left-1/2 top-2 h-1.5 w-8 -translate-x-1/2 rounded-full bg-black/10" />
      <div
        className="pointer-events-none absolute inset-x-3 bottom-5 top-[24px] opacity-[0.10]"
        style={{
          background: 'repeating-linear-gradient(transparent 0 22px,currentColor 22px 23px)',
        }}
      />
      <div className="relative h-[22px] shrink-0 cursor-grab">
        <button
          data-no-drag
          aria-label={t('menu.expand')}
          title={t('menu.expand')}
          onClick={() => openWidget('notes', id)}
          className="absolute top-1 right-2 grid size-5 place-items-center rounded-md opacity-60 hover:bg-black/10 hover:opacity-100"
        >
          <Maximize2 size={12} />
        </button>
      </div>
      <textarea
        data-scroll
        value={preview ? t('notes.preview') : text}
        readOnly={preview}
        onChange={(e) => useData.getState().setNote(id, { text: e.target.value })}
        placeholder={t('notes.placeholder')}
        spellCheck={false}
        className="scroll-none min-h-0 w-full flex-1 overscroll-contain resize-none bg-transparent relative px-4 pb-1 text-[13.5px] leading-[23px] outline-none placeholder:text-current placeholder:opacity-40"
      />
      <div className="flex shrink-0 justify-end gap-1.5 px-3 py-2.5 transition-opacity [@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
        {(Object.keys(PALETTE) as NoteColor[]).map((c) => (
          <button
            key={c}
            data-no-drag
            aria-label={t('notes.color', { c })}
            onClick={() => useData.getState().setNote(id, { color: c })}
            className={cn(
              'size-3.5 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)] transition-transform hover:scale-125',
              c === color && 'ring-2 ring-black/25 ring-offset-1 ring-offset-transparent',
            )}
            style={{ background: PALETTE[c].dot }}
          />
        ))}
      </div>
    </WidgetShell>
  );
}
