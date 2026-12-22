import { useEffect, useRef, useState } from 'react';
import { useUI } from '@/store/ui';
import type { Snippet } from './data';
import { t } from './messages';

/** 复制后在原处显示片刻的对勾 */
export function useCopy() {
  const [copied, setCopied] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async ({ id, text }: Snippet) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(undefined), 1500);
    } catch {
      useUI.getState().toast(t('copyFailed'));
    }
  };
  return { copied, copy };
}
