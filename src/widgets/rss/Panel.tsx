import { ConnectSource } from '@/components/ui/ConnectSource';
import { useNeedsAccess } from '@/lib/siteAccess';
import { useState } from 'react';
import { RefreshCw, RotateCw, Rss, Trash2 } from 'lucide-react';
import { Button, IconButton, Segmented, TextInput } from '@/components/ui/controls';
import { t as common } from '@/i18n';
import { useNow } from '@/lib/hooks';
import { hostOf } from '@/lib/url';
import { cn, isExtension } from '@/lib/utils';
import { useSettings } from '@/store/settings';
import { useUI } from '@/store/ui';
import type { PanelProps } from '../define';
import { SaveForLater } from '../SaveForLater';
import { useGrowingList } from '../useGrowingList';
import { readWidgetConfig, useWidgetConfig } from '../useWidgetConfig';
import {
  cachedItems,
  loadSource,
  MAX_SOURCES,
  primeSources,
  rssConfig,
  useArticles,
  type Article,
  type Source,
} from './data';
import { t } from './messages';
import { ago } from './time';

type Tab = 'articles' | 'sources';

export default function RssPanel({ id }: PanelProps) {
  const [{ sources }] = useWidgetConfig(rssConfig, id);
  return sources.length ? (
    <Reader id={id} sources={sources} />
  ) : (
    <div className="flex flex-col gap-4 px-6 pb-6 pt-1">
      <AddSource id={id} />
      <div className="flex flex-col items-center gap-2 py-6 text-[13px] text-muted">
        <Rss size={30} strokeWidth={1.5} aria-hidden />
        {t('empty')}
      </div>
      <Hint />
    </div>
  );
}

const Hint = () => (
  <p className="text-[11.5px] leading-relaxed text-muted">
    {!isExtension && t('hintWeb') + ' '}
    {t('hint')}
  </p>
);

function Reader({ id, sources }: { id: string; sources: Source[] }) {
  const [tab, setTab] = useState<Tab>('articles');
  const { articles, failed, loading, ready, reload } = useArticles(sources);
  return (
    <div className="flex min-h-0 flex-col gap-3 px-6 pb-6 pt-1">
      <div className="flex shrink-0 items-center gap-2">
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'articles', label: t('articles') },
            { value: 'sources', label: `${t('sources')} ${sources.length}` },
          ]}
        />
        <span role="status" className="min-w-0 flex-1 truncate text-right text-[12px] text-muted">
          {loading ? t('loading') : failed.length > 0 && t('some', { n: failed.length })}
        </span>
        <IconButton label={common('common.refresh')} disabled={loading} onClick={reload}>
          <RefreshCw size={15} className={cn(loading && 'animate-spin')} />
        </IconButton>
      </div>
      {tab === 'articles' && failed.length > 0 && !loading && (
        <button className="text-left text-xs text-accent" onClick={() => setTab('sources')}>
          {t('reconnect')}
        </button>
      )}
      {tab === 'articles' ? (
        <ArticleList
          articles={articles}
          empty={ready ? t('noItems') : t(loading ? 'loading' : 'failed')}
        />
      ) : (
        <Sources id={id} sources={sources} failed={failed} reload={reload} />
      )}
    </div>
  );
}

function ArticleList({ articles, empty }: { articles: Article[]; empty: string }) {
  const now = useNow(60_000).getTime();
  const newTab = useSettings((s) => s.openInNewTab);
  const { shown, more } = useGrowingList(articles);
  return (
    <ul className="scroll-thin max-h-[58vh] min-h-40 overflow-y-auto overscroll-contain rounded-2xl bg-card p-1">
      {shown.map((x) => (
        <li key={x.url} className="flex items-center gap-1 rounded-xl pr-1.5 hover:bg-hover">
          <a
            href={x.url}
            target={newTab ? '_blank' : undefined}
            rel="noopener noreferrer"
            className="min-w-0 flex-1 px-3 py-2 visited:text-muted"
          >
            <span className="line-clamp-2 text-[13.5px] leading-snug">{x.title}</span>
            <span className="mt-0.5 flex gap-1.5 text-[11.5px] text-muted">
              <span className="truncate">{x.source}</span>
              {x.at !== undefined && <span className="shrink-0">{ago(x.at, now)}</span>}
            </span>
          </a>
          <SaveForLater url={x.url} title={x.title} />
        </li>
      ))}
      {more}
      {!shown.length && <li className="py-14 text-center text-[13px] text-muted">{empty}</li>}
    </ul>
  );
}

function Sources({
  id,
  sources,
  failed,
  reload,
}: {
  id: string;
  sources: Source[];
  failed: string[];
  reload: () => void;
}) {
  const [, set] = useWidgetConfig(rssConfig, id);
  function remove(source: Source, index: number) {
    const items = cachedItems(sources, source.url);
    const next = sources.filter((x) => x.url !== source.url);
    primeSources(sources, next);
    set({ sources: next });
    useUI.getState().toast(t('removed', { name: source.title }), {
      label: common('common.undo'),
      run: () => {
        const now = readWidgetConfig(rssConfig, id).sources;
        if (now.some((x) => x.url === source.url) || now.length >= MAX_SOURCES) return;
        const back = now.toSpliced(index, 0, source);
        primeSources(now, back, items && { [source.url]: items });
        set({ sources: back });
      },
    });
  }
  return (
    <div className="scroll-thin -m-1 flex max-h-[58vh] min-h-0 flex-col gap-3 overflow-y-auto p-1">
      <AddSource id={id} />
      <ul className="divide-y divide-line rounded-2xl bg-card px-1">
        {sources.map((x, i) => (
          <li key={x.url} className="flex items-center gap-1 py-1.5 pl-3 pr-1">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13.5px] font-medium">{x.title}</span>
              <span className="block truncate text-[12px] text-muted">
                {hostOf(x.url)}
                {failed.includes(x.url) && ' · ' + t('failed')}
              </span>
            </span>
            <SourceAccess source={x} reload={reload} failed={failed.includes(x.url)} />
            <IconButton label={t('remove', { name: x.title })} onClick={() => remove(x, i)}>
              <Trash2 size={15} />
            </IconButton>
          </li>
        ))}
      </ul>
      <Hint />
    </div>
  );
}

function AddSource({ id }: { id: string }) {
  const [{ sources }, set] = useWidgetConfig(rssConfig, id);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const full = sources.length >= MAX_SOURCES;

  async function add() {
    setBusy(true);
    setMessage('');
    const result = await loadSource(input);
    setBusy(false);
    if (result.type === 'found') {
      setInput(result.url);
      return setMessage(t('found'));
    }
    if (result.type === 'error') return setMessage(t(isExtension ? 'error' : 'errorWeb'));
    if (result.type !== 'ok') return setMessage(t(result.type));
    // 等待期间列表可能已变化，以最新的为准
    const now = readWidgetConfig(rssConfig, id).sources;
    if (now.some((x) => x.url === result.source.url)) return setMessage(t('exists'));
    if (now.length >= MAX_SOURCES) return;
    const next = [...now, result.source];
    primeSources(now, next, { [result.source.url]: result.items });
    set({ sources: next });
    setInput('');
  }

  return (
    <div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (input.trim() && !busy && !full) void add();
        }}
      >
        <TextInput
          data-autofocus
          className="min-w-0 flex-1"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={full}
          placeholder={full ? t('limit', { n: MAX_SOURCES }) : t('address')}
          aria-label={t('address')}
          spellCheck={false}
        />
        <Button
          type="submit"
          variant="primary"
          className="h-10"
          disabled={busy || full || !input.trim()}
        >
          {busy ? t('loading') : common('common.add')}
        </Button>
      </form>
      {message && (
        <p role="alert" className="mt-2 text-[12.5px] text-accent">
          {message}
        </p>
      )}
    </div>
  );
}

function SourceAccess({
  source,
  reload,
  failed,
}: {
  source: Source;
  reload: () => void;
  failed: boolean;
}) {
  const blocked = useNeedsAccess(source.url);
  if (blocked) return <ConnectSource url={source.url} onConnect={reload} />;
  return failed ? (
    <IconButton label={t('retry', { name: source.title })} onClick={reload}>
      <RotateCw size={14} />
    </IconButton>
  ) : null;
}
