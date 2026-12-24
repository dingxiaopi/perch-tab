/** 日历订阅管理：粘贴 ICS 地址或导入 .ics 文件，事件显示在「今日」和月历里。 */
import { ConnectSource } from '@/components/ui/ConnectSource';
import { useNeedsAccess } from '@/lib/siteAccess';
import { useRef, useState } from 'react';
import { CalendarDays, RefreshCw, Trash2, Upload } from 'lucide-react';
import { Button, IconButton, TextInput } from '@/components/ui/controls';
import { Modal } from '@/components/ui/Modal';
import { locale, t } from '@/i18n';
import { cn, isExtension } from '@/lib/utils';
import {
  importCalendar,
  refreshCalendar,
  removeCalendar,
  subscribeCalendar,
  useCalendarCache,
  type AddResult,
} from '@/store/calendars';
import { useData, type CalendarSource } from '@/store/data';
import { useUI } from '@/store/ui';

export default function Calendars() {
  const sources = useData((s) => s.calendars);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);

  const run = async (task: Promise<AddResult>) => {
    setBusy(true);
    setError('');
    const result = await task;
    setBusy(false);
    if (result === 'ok') {
      setUrl('');
      return useUI.getState().toast(t('ics.added'));
    }
    setError(
      t(
        result === 'failed'
          ? isExtension
            ? 'ics.failed'
            : 'ics.failedWeb'
          : (`ics.${result}` as 'ics.invalid' | 'ics.exists' | 'ics.denied'),
      ),
    );
  };

  return (
    <Modal
      onClose={useUI.getState().closeModal}
      title={t('ics.title')}
      subtitle={t('ics.desc')}
      width={560}
    >
      <div className="scroll-thin min-h-0 overflow-y-auto px-6 pb-6 pt-1">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (url.trim() && !busy) void run(subscribeCalendar(url));
          }}
        >
          <TextInput
            data-autofocus
            className="min-w-0 flex-1"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={t('ics.url')}
            aria-label={t('ics.url')}
            spellCheck={false}
          />
          <Button type="submit" variant="primary" className="h-10" disabled={busy || !url.trim()}>
            {t(busy ? 'ics.adding' : 'ics.subscribe')}
          </Button>
        </form>
        {error && (
          <p role="alert" className="mt-2 text-[12.5px] text-red-500">
            {error}
          </p>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => file.current?.click()}
          className="mt-2 flex items-center gap-1.5 rounded-lg px-1 py-1 text-[12.5px] text-accent hover:underline"
        >
          <Upload size={13} /> {t('ics.import')}
        </button>
        <input
          ref={file}
          type="file"
          accept=".ics,text/calendar"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void run(importCalendar(f));
            e.target.value = '';
          }}
        />
        <ul className="mt-4 divide-y divide-line">
          {sources.map((x) => (
            <Source key={x.id} source={x} />
          ))}
        </ul>
        {!sources.length && (
          <div className="rounded-xl bg-soft px-4 py-3 text-[12.5px] leading-relaxed text-muted">
            <p className="flex items-center gap-1.5 font-medium text-fg">
              <CalendarDays size={14} /> {t('ics.where')}
            </p>
            <p className="mt-1">{t('ics.whereGoogle')}</p>
            <p>{t('ics.whereApple')}</p>
            <p>{t('ics.whereOutlook')}</p>
          </div>
        )}
      </div>
    </Modal>
  );
}

function Source({ source }: { source: CalendarSource }) {
  const blocked = useNeedsAccess(source.url ?? '');
  const failed = useCalendarCache((s) => s.failed[source.id]);
  const [busy, setBusy] = useState(false);
  return (
    <li className="flex items-center gap-2 py-2">
      <span className="size-2.5 shrink-0 rounded-full" style={{ background: source.color }} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px]">{source.name}</span>
        <span
          className={cn('block truncate text-[11.5px]', failed ? 'text-red-500' : 'text-muted')}
        >
          {failed
            ? t(source.url ? 'ics.stale' : 'ics.missing')
            : source.url
              ? source.updatedAt &&
                t('ics.updated', { time: new Date(source.updatedAt).toLocaleString(locale()) })
              : t('ics.file')}
        </span>
      </span>
      {source.url &&
        (blocked ? (
          <ConnectSource url={source.url} onConnect={() => void refreshCalendar(source)} />
        ) : (
          <IconButton
            label={t('common.refresh')}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await refreshCalendar(source);
              setBusy(false);
            }}
          >
            <RefreshCw size={14} className={cn(busy && 'animate-spin')} />
          </IconButton>
        ))}
      <IconButton
        label={t('ics.remove', { name: source.name })}
        onClick={async () => {
          const undo = await removeCalendar(source);
          useUI.getState().toast(t('common.deleted', { name: source.name }), {
            label: t('common.undo'),
            run: () => void undo(),
          });
        }}
      >
        <Trash2 size={14} />
      </IconButton>
    </li>
  );
}
