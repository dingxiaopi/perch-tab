import { useDeferredValue, useMemo } from 'react';
import { useNow } from '@/lib/hooks';
import { t } from './messages';
import { transform, type Op, type Result } from './transform';

export function useResult(op: Op, text: string) {
  // 长文本的处理排在输入之后，打字不卡
  const source = useDeferredValue(text);
  const clock = useNow(op === 'time' && !text.trim() ? 1000 : 3600_000);
  // 只有「留空为现在」需要跟着时间更新
  const now = op === 'time' && !source.trim() ? clock : undefined;
  return useMemo(() => transform(op, source, now ?? new Date()), [op, source, now]);
}

export const errorText = (x: Extract<Result, { error: unknown }>) =>
  x.line ? t('badJsonAt', { line: x.line, col: x.col! }) : t(x.error);
