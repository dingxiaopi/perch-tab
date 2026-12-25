import { useState } from 'react';
import { cn } from '@/lib/utils';

/** 可以直接改的一段文字：长了自动换行，回车或离开时保存，清空则恢复原文 */
export function GrowingText({
  value,
  label,
  onSave,
  className,
}: {
  value: string;
  label: string;
  onSave: (value: string) => void;
  className?: string;
}) {
  const [draft, setDraft] = useState<string>();
  const text = draft ?? value;
  const commit = () => {
    const v = text.trim();
    setDraft(undefined);
    if (v && v !== value) onSave(v);
  };
  return (
    // 看不见的同样文字撑开高度
    <span
      className={cn(
        'grid min-w-0 flex-1 leading-[20px] [&>*]:col-start-1 [&>*]:row-start-1',
        className,
      )}
    >
      <span aria-hidden className="invisible whitespace-pre-wrap [overflow-wrap:anywhere]">
        {text + '\u200b'}
      </span>
      <textarea
        rows={1}
        aria-label={label}
        value={text}
        onChange={(e) => setDraft(e.target.value.replace(/\s*\n\s*/g, ' '))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
          e.preventDefault();
          e.currentTarget.blur();
        }}
        className="size-full resize-none overflow-hidden bg-transparent outline-none [overflow-wrap:anywhere] [text-decoration:inherit]"
      />
    </span>
  );
}
