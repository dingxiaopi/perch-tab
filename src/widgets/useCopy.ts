import { useEffect, useRef, useState } from 'react';
import { t } from '@/i18n';
import { useUI } from '@/store/ui';

/** 复制后在原处显示片刻的对勾。同一处有多个按钮时用 id 区分 */
export function useCopy() {
  const [copied, setCopied] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async (data: string | ClipboardItem, id = 'copied') => {
    try {
      await (typeof data === 'string'
        ? navigator.clipboard.writeText(data)
        : navigator.clipboard.write([data]));
      setCopied(id);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(undefined), 1500);
    } catch {
      useUI.getState().toast(t('menu.copyFailed'));
    }
  };
  return { copied, copy };
}
