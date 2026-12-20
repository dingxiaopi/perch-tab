import { useState } from 'react';
import { cn } from '@/lib/utils';
import { useData, type NoteColor } from '@/store/data';
import { Maximize2, Palette, Check } from 'lucide-react';
import { openWidget, type WidgetProps } from './registry';
import { WidgetShell } from './shell';
import { t } from '@/i18n';

export const PALETTE: Record<NoteColor, { bg: string; fg: string; dot: string }> = {
  yellow: { bg: 'linear-gradient(160deg,#fff8d1 0%,#ffe998 100%)', fg: '#4a3b00', dot: '#ffd43b' },
  pink: { bg: 'linear-gradient(160deg,#ffe0ea 0%,#ffbcd0 100%)', fg: '#5a1a2e', dot: '#ff8fb1' },
  blue: { bg: 'linear-gradient(160deg,#dff0ff 0%,#b5dcff 100%)', fg: '#0f3456', dot: '#6cb6ff' },
  green: { bg: 'linear-gradient(160deg,#e2f8e4 0%,#b9ecc0 100%)', fg: '#12401c', dot: '#6fd38a' },
  purple: { bg: 'linear-gradient(160deg,#efe4ff 0%,#d6c1ff 100%)', fg: '#33195e', dot: '#b18cff' },
  paper: { bg: 'linear-gradient(160deg,#ffffff 0%,#f1f1f4 100%)', fg: '#1c1c1e', dot: '#d9d9de' },
};

export function NoteColors({
  id,
  color,
  compact = false,
  onPick,
}: {
  id: string;
  color: NoteColor;
  compact?: boolean;
  onPick?: () => void;
}) {
  return (
    <div className={cn('flex items-center', compact ? 'gap-0.5' : 'gap-2 max-sm:gap-1.5')}>
      {(Object.keys(PALETTE) as NoteColor[]).map((c) => {
        const label = t('notes.color', { c: t(`notes.${c}`) });
        return (
          <button
            key={c}
            data-no-drag
            title={label}
            aria-label={label}
            aria-pressed={c === color}
            onClick={() => {
              useData.getState().setNote(id, { color: c });
              onPick?.();
            }}
            className={cn(
              'grid shrink-0 place-items-center rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)] transition-transform hover:scale-110',
              compact ? 'size-5' : 'size-6 max-sm:size-5',
            )}
            style={{ background: PALETTE[c].dot, color: PALETTE[c].fg }}
          >
            {c === color && <Check size={compact ? 12 : 14} strokeWidth={2.5} />}
          </button>
        );
      })}
    </div>
  );
}

export function ruledPaper(ruled = true, step = 23, offset = 4) {
  if (!ruled) return;
  return {
    backgroundImage: `repeating-linear-gradient(transparent 0 ${step - 1}px, color-mix(in srgb, currentColor 12%, transparent) ${step - 1}px ${step}px)`,
    backgroundPosition: '0 ' + offset + 'px',
    backgroundAttachment: 'local',
  };
}

export default function Notes({ id, preview }: WidgetProps) {
  const note = useData((s) => s.notes[id]);
  const color = note?.color ?? 'yellow';
  const p = PALETTE[color] ?? PALETTE.yellow;
  const [colors, setColors] = useState(false);
  const text = note?.text ?? '';

  return (
    <WidgetShell plain className="group flex flex-col" style={{ background: p.bg, color: p.fg }}>
      <div
        className="relative flex h-[27px] shrink-0 cursor-grab items-center justify-center gap-2 border-b border-black/5"
        style={{ background: `linear-gradient(110deg,${p.dot}d9,${p.dot}73)` }}
      >
        {Array.from({ length: 6 }, (_, i) => (
          <span
            key={i}
            className="relative mt-1 size-1.5 rounded-full bg-black/35 shadow-[0_1px_0_#fff9] before:absolute before:-top-3 before:left-px before:h-[16px] before:w-1 before:rounded-full before:bg-linear-to-r before:from-white before:to-[#d0ccc3] before:shadow-[1px_1px_2px_#50351155]"
          />
        ))}
        <div
          className="absolute top-0 left-0 z-10"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setColors(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && colors) {
              e.stopPropagation();
              setColors(false);
              e.currentTarget.querySelector('button')?.focus();
            }
          }}
        >
          <button
            data-no-drag
            aria-expanded={colors}
            title={t('notes.palette')}
            aria-label={t('notes.palette')}
            className="ml-1 grid size-[27px] place-items-center rounded-lg opacity-70 hover:bg-black/10 hover:opacity-100"
            onClick={() => setColors(!colors)}
          >
            <Palette size={14} />
          </button>
          {colors && (
            <div
              data-no-open
              data-no-drag
              className="absolute top-7 left-1 flex rounded-xl bg-white p-2 shadow-lg"
            >
              <NoteColors id={id} color={color} compact onPick={() => setColors(false)} />
            </div>
          )}
        </div>
        <button
          data-no-drag
          aria-label={t('menu.expand')}
          title={t('menu.expand')}
          onClick={() => openWidget('notes', id)}
          className="absolute top-1 right-2.5 grid size-5 place-items-center rounded-md opacity-60 hover:bg-black/10 hover:opacity-100"
        >
          <Maximize2 size={12} />
        </button>
      </div>
      <textarea
        data-scroll
        aria-label={t('widget.notes.name')}
        style={ruledPaper(note?.ruled)}
        value={preview ? t('notes.preview') : text}
        readOnly={preview}
        onChange={(e) => useData.getState().setNote(id, { text: e.target.value })}
        placeholder={t('notes.placeholder')}
        spellCheck={false}
        className="scroll-none min-h-0 w-full flex-1 overscroll-contain resize-none bg-transparent relative px-3.5 pb-1 pt-1 text-[13.5px] leading-[23px] outline-none placeholder:text-current placeholder:opacity-60"
      />
    </WidgetShell>
  );
}
