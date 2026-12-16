/** 便签详情：大编辑区，和桌面上的便签实时同步。 */
import { t } from '@/i18n';
import { cn } from '@/lib/utils';
import { useData, type NoteColor } from '@/store/data';
import { PALETTE } from '../Notes';
import type { PanelProps } from '../registry';

export default function NotesPanel({ id }: PanelProps) {
  const note = useData((s) => s.notes[id]);
  const color = note?.color ?? 'yellow';
  const p = PALETTE[color];
  const text = note?.text ?? '';
  return (
    <div className="flex flex-col gap-3 px-6 pb-6">
      <textarea
        data-autofocus
        value={text}
        onChange={(e) => useData.getState().setNote(id, { text: e.target.value })}
        placeholder={t('notes.placeholder')}
        className="h-[50vh] min-h-[240px] w-full resize-none rounded-[16px] p-5 text-[15px] leading-relaxed outline-none placeholder:opacity-50"
        style={{ background: p.bg, color: p.fg }}
      />
      <div className="flex items-center gap-2">
        {(Object.keys(PALETTE) as NoteColor[]).map((c) => (
          <button
            key={c}
            onClick={() => useData.getState().setNote(id, { color: c })}
            aria-label={t('notes.color', { c })}
            className={cn(
              'size-6 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)] transition-transform hover:scale-110',
              c === color && 'ring-2 ring-accent ring-offset-2 ring-offset-[var(--panel-solid)]',
            )}
            style={{ background: PALETTE[c].dot }}
          />
        ))}
        <span className="ml-auto text-[12px] text-faint tabular-nums">
          {t('notes.chars', { n: text.length })}
        </span>
      </div>
    </div>
  );
}
