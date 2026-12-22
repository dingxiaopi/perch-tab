import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/controls';
import { t } from '@/i18n';

/** 只在当前棋局有进度时确认，用原来的工具栏位置，不叠第二层弹窗。 */
export function useGameRestart(hasProgress: boolean) {
  const [pending, setPending] = useState<{ run: () => void }>();
  const cancel = useRef<HTMLButtonElement>(null);
  function request(run: () => void) {
    if (hasProgress) setPending({ run });
    else run();
  }

  useEffect(() => {
    if (!pending) return;
    const dialog = cancel.current?.closest('[role="dialog"]');
    cancel.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setPending(undefined);
    }
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      dialog?.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true });
    };
  }, [pending]);

  const prompt = pending && (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-accent-soft p-2.5">
      <span role="alert" className="min-w-28 flex-1 text-[13px] font-medium">
        {t('game.discard')}
      </span>
      <div className="ml-auto flex gap-2">
        <Button size="sm" ref={cancel} onClick={() => setPending(undefined)}>
          {t('common.cancel')}
        </Button>
        <Button
          size="sm"
          variant="primary"
          onClick={() => {
            setPending(undefined);
            pending.run();
          }}
        >
          {t('game.restart')}
        </Button>
      </div>
    </div>
  );
  return { request, prompt, confirming: !!pending };
}
