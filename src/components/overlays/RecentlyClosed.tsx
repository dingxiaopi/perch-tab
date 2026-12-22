/** 最近关闭的标签页和窗口：点一下恢复。首次使用时先说明再申请权限。 */
import { useCallback, useEffect, useState } from 'react';
import { AppWindow, History, Loader2, RotateCcw } from 'lucide-react';
import { getLang, t } from '@/i18n';
import {
  canReadClosed,
  closedAgo,
  listClosed,
  requestClosed,
  restoreClosed,
  revokeClosed,
  watchClosed,
  type ClosedEntry,
} from '@/lib/closedTabs';
import { useNow } from '@/lib/hooks';
import { hostOf } from '@/lib/url';
import { useUI } from '@/store/ui';
import { SiteIcon } from '../shell/SiteIcon';
import { Button } from '../ui/controls';
import { Modal } from '../ui/Modal';

type State = 'loading' | 'ask' | 'denied' | 'failed' | ClosedEntry[];

export default function RecentlyClosed() {
  const close = useUI((s) => s.closeModal);
  const now = useNow(60_000).getTime();
  const [state, setState] = useState<State>('loading');
  const [granted, setGranted] = useState(false);

  const load = useCallback(
    () =>
      listClosed().then(setState, () => {
        setState('failed');
      }),
    [],
  );
  useEffect(() => {
    canReadClosed().then(
      (ok) => (ok ? setGranted(true) : setState('ask')),
      () => setState('failed'),
    );
  }, []);
  useEffect(() => {
    if (!granted) return;
    void load();
    return watchClosed(() => void load());
  }, [granted, load]);

  const allow = () =>
    requestClosed().then(
      (ok) => (ok ? setGranted(true) : setState('denied')),
      () => setState('failed'),
    );
  const restore = (id: string) =>
    restoreClosed(id).catch(() => {
      useUI.getState().toast(t('closed.restoreFailed'));
      void load();
    });
  const revoke = async () => {
    if (!(await revokeClosed().catch(() => false))) return;
    setGranted(false);
    setState('ask');
  };

  return (
    <Modal onClose={close} title={t('closed.title')} subtitle={t('closed.sub')} width={520}>
      {state === 'loading' ? (
        <div className="flex h-48 items-center justify-center text-muted">
          <Loader2 className="animate-spin" size={20} />
        </div>
      ) : state === 'ask' || state === 'denied' ? (
        <div className="flex flex-col items-center gap-3 px-8 pb-8 pt-3 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent">
            <History size={24} aria-hidden />
          </span>
          <p className="max-w-[400px] text-[13.5px] leading-relaxed">{t('closed.why')}</p>
          <p className="max-w-[400px] text-[12.5px] leading-relaxed text-muted">
            {t('closed.warning')}
          </p>
          <Button autoFocus variant="primary" className="mt-1" onClick={() => void allow()}>
            {t('closed.allow')}
          </Button>
          {state === 'denied' && (
            <p role="status" className="text-[12.5px] text-muted">
              {t('closed.denied')}
            </p>
          )}
        </div>
      ) : state === 'failed' ? (
        <div className="flex flex-col items-center gap-3 px-8 py-10 text-[13.5px] text-muted">
          <p role="alert">{t('closed.failed')}</p>
          <Button onClick={() => void load()}>{t('common.retry')}</Button>
        </div>
      ) : (
        <>
          {state.length ? (
            <ul className="scroll-thin min-h-0 overflow-y-auto px-4 pb-2">
              {state.map((entry) => (
                <li key={entry.id}>
                  <Row entry={entry} now={now} onRestore={() => void restore(entry.id)} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-8 py-12 text-center text-[13.5px] text-muted">{t('closed.empty')}</p>
          )}
          <div className="mx-6 flex shrink-0 items-center gap-3 border-t border-line py-3 text-[11.5px] text-muted">
            <span className="flex-1">{t('closed.note')}</span>
            <button
              className="shrink-0 hover:text-fg hover:underline"
              onClick={() => void revoke()}
            >
              {t('closed.revoke')}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

function Row({
  entry,
  now,
  onRestore,
}: {
  entry: ClosedEntry;
  now: number;
  onRestore: () => void;
}) {
  const page = entry.pages[0]!;
  const title = entry.window ? t('closed.window', { n: entry.pages.length }) : page.title;
  const detail = entry.window
    ? entry.pages.map((x) => x.title).join(' · ')
    : hostOf(page.url) || page.url;
  return (
    <button
      onClick={onRestore}
      title={entry.pages.map((x) => x.title).join('\n')}
      aria-label={t('closed.restore', { name: title })}
      className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left outline-none hover:bg-hover focus-visible:bg-accent-soft"
    >
      {entry.window ? (
        <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-accent-soft text-accent">
          <AppWindow size={17} aria-hidden />
        </span>
      ) : (
        <span className="size-8 shrink-0" style={{ ['--radius' as string]: '28%' }}>
          <SiteIcon name={page.title} url={page.url} icon={{ mode: 'auto' }} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-medium">{title}</span>
        <span className="block truncate text-[12px] text-muted">{detail}</span>
      </span>
      <span className="shrink-0 text-[11.5px] tabular-nums text-muted">
        {now - entry.at < 60_000 ? t('closed.now') : closedAgo(entry.at, now, getLang())}
      </span>
      <RotateCcw
        size={15}
        aria-hidden
        className="shrink-0 text-faint group-hover:text-accent group-focus-visible:text-accent"
      />
    </button>
  );
}
