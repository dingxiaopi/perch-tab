import { ConnectSource } from '@/components/ui/ConnectSource';
import { HotTabs } from '../HotTabs';
/** 热搜榜详情：完整榜单、选择显示的榜单、可选的 DailyHotApi 实例。 */
import { useState } from 'react';
import {
  ArrowUpRight,
  ChevronUp,
  ChevronDown,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { Button, Switch, TextInput } from '@/components/ui/controls';
import { t } from '@/i18n';
import { useFeedChoice } from '@/lib/feed';
import { SaveForLater } from '../SaveForLater';
import type { PanelProps } from '../registry';
import { fmtHot, HOT_SOURCES, hotName, hotSource, useHotList } from '@/lib/hot';
import { allowSite, sitePattern } from '@/lib/siteAccess';
import { useUI } from '@/store/ui';
import { cn } from '@/lib/utils';
import { hotFor, useData } from '@/store/data';
import { useSettings } from '@/store/settings';

export default function HotPanel({ id }: PanelProps) {
  const cfg = useData((s) => hotFor(s, id));
  const setHot = useData((s) => s.setHot);
  const sources = cfg.sources.filter(hotSource);
  const [selected, pick] = useFeedChoice(id, sources);
  const [preview, setPreview] = useState<string>();
  const current = preview ?? selected ?? HOT_SOURCES[0]!.id;
  const [manage, setManage] = useState(false);
  const [api, setApi] = useState(cfg.api);
  const [invalid, setInvalid] = useState(false);
  const ordered = [
    ...sources.map((x) => hotSource(x)!),
    ...HOT_SOURCES.filter((s) => !sources.includes(s.id)),
  ];
  const choose = (source: string) => {
    if (sources.includes(source)) {
      pick(source);
      setPreview(undefined);
    } else setPreview(source);
    setManage(false);
  };
  const subscribe = (source: string, enabled: boolean) => {
    setHot(id, { sources: enabled ? [...sources, source] : sources.filter((x) => x !== source) });
    if (enabled && (preview === source || !selected)) {
      pick(source);
      setPreview(undefined);
    } else if (!enabled && selected === source) {
      const next = sources.find((x) => x !== source);
      if (next) pick(next);
    }
  };
  const move = (index: number, delta: number) => {
    const next = [...sources];
    const item = next.splice(index, 1)[0]!;
    next.splice(index + delta, 0, item);
    setHot(id, { sources: next });
    if (selected) pick(selected);
  };
  return (
    <div className="flex min-h-0 flex-col gap-3 overflow-hidden px-4 pb-5 md:grid md:h-[min(66vh,620px)] md:grid-rows-[minmax(0,1fr)] md:px-5 md:grid-cols-[236px_minmax(0,1fr)]">
      <div className="flex shrink-0 items-center gap-2 md:hidden">
        <HotTabs sources={ordered.map((s) => s.id)} current={current} pick={choose} panel />
        <button
          aria-expanded={manage}
          onClick={() => setManage(!manage)}
          className="flex items-center gap-1 rounded-lg bg-accent-soft px-3 py-2 text-xs text-accent"
        >
          <SlidersHorizontal size={13} />
          {t(manage ? 'common.back' : 'common.manage')}
        </button>
      </div>
      <aside
        className={cn(
          'scroll-thin flex min-h-0 flex-col gap-1 overflow-y-auto overscroll-contain rounded-2xl bg-soft p-2',
          !manage && 'max-md:hidden',
        )}
      >
        <h4 className="px-1 pt-1 text-[13px] font-semibold">{t('hot.subscribed')}</h4>
        <p className="px-1 pb-1 text-[11px] text-muted">
          {t(sources.length ? 'hot.cardHint' : 'hot.none')}
        </p>
        {ordered.map((s, index) => {
          const on = index < sources.length;
          return (
            <div key={s.id}>
              {index === sources.length && (
                <h4 className="mx-1 mb-1 mt-2 border-t border-line pt-3 text-[12px] font-medium text-muted">
                  {t('hot.discover')}
                </h4>
              )}
              <div
                className={cn(
                  'group flex items-center gap-1 rounded-[10px] px-2 py-1.5',
                  current === s.id ? 'bg-accent-soft' : 'hover:bg-hover',
                )}
              >
                <button
                  aria-pressed={current === s.id}
                  onClick={() => choose(s.id)}
                  title={hotName(s)}
                  className={cn(
                    'flex min-w-0 flex-1 items-center gap-2 text-left text-[13px]',
                    current === s.id && 'font-semibold text-accent',
                  )}
                >
                  <span className="size-2 shrink-0 rounded-full" style={{ background: s.color }} />
                  <span className="truncate">{hotName(s)}</span>
                </button>
                {on && sources.length > 1 && (
                  <div className="flex shrink-0 text-muted transition-opacity [@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
                    {[-1, 1].map((delta) => {
                      const label = t(delta < 0 ? 'menu.moveUp' : 'menu.moveDown');
                      const Icon = delta < 0 ? ChevronUp : ChevronDown;
                      return (
                        <button
                          key={delta}
                          title={label}
                          aria-label={label + ' ' + hotName(s)}
                          disabled={index + delta < 0 || index + delta >= sources.length}
                          onClick={() => move(index, delta)}
                          className="grid size-6 place-items-center rounded-md hover:bg-card hover:text-accent disabled:pointer-events-none disabled:opacity-25"
                        >
                          <Icon size={15} />
                        </button>
                      );
                    })}
                  </div>
                )}
                <Switch checked={on} label={hotName(s)} onChange={(v) => subscribe(s.id, v)} />
              </div>
            </div>
          );
        })}
        <details className="mt-2 px-1">
          <summary className="cursor-pointer text-[12px] font-medium text-muted hover:text-fg">
            {t('hot.api')}
          </summary>
          <div className="mt-2 mb-1">
            <TextInput
              placeholder="https://dailyhot.example"
              aria-label={t('hot.api')}
              type="password"
              autoComplete="off"
              value={api}
              onChange={(e) => {
                setInvalid(false);
                setApi(e.target.value);
              }}
            />
            <Button
              className="mt-2"
              onClick={async () => {
                const v = api.trim();
                if (v && !sitePattern(v)) return setInvalid(true);
                if (v && !(await allowSite(v)))
                  return useUI.getState().toast(t('set.accessDenied'));
                setHot(id, { api: v });
                useUI.getState().toast(t('common.saved'));
              }}
            >
              {t('common.save')}
            </Button>
            {invalid && (
              <p role="alert" className="mt-1 text-xs text-red-500">
                {t('hot.invalid')}
              </p>
            )}
          </div>
        </details>
        <p className="px-1 text-[11.5px] leading-relaxed text-muted">
          {t('hot.apiDescWeb')}{' '}
          <a
            href="https://github.com/imsyy/DailyHotApi"
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent hover:underline"
          >
            DailyHotApi
          </a>
        </p>
      </aside>
      {cfg.api ? (
        <FullList manage={manage} id={current} api={cfg.api} />
      ) : (
        <Destination id={current} manage={manage} />
      )}
    </div>
  );
}

function Destination({ id, manage }: { id: string; manage: boolean }) {
  const source = hotSource(id)!;
  const newTab = useSettings((s) => s.openInNewTab);
  return (
    <section
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-2xl bg-soft px-3 py-10 text-center',
        manage && 'max-md:hidden',
      )}
    >
      <span className="flex items-center gap-2 text-sm text-muted">
        <span className="size-2 rounded-full" style={{ background: source.color }} />
        {new URL(source.url).hostname}
      </span>
      <a
        href={source.url}
        target={newTab ? '_blank' : undefined}
        rel="noopener noreferrer"
        className="flex items-center gap-1.5 rounded-full bg-accent-soft px-4 py-2 text-sm font-semibold text-accent hover:underline"
      >
        {t('hot.visit', { name: hotName(source) })}
        <ArrowUpRight size={16} />
      </a>
    </section>
  );
}

function FullList({ id, api, manage }: { id: string; api: string; manage: boolean }) {
  const { items, error, loading, reload, connect } = useHotList(id, api);
  const [query, setQuery] = useState('');
  const term = query.trim().toLowerCase();
  const matches = items
    ?.map((item, rank) => ({ item, rank }))
    .filter(({ item }) => item.title.toLowerCase().includes(term));
  const newTab = useSettings((s) => s.openInNewTab);
  if (connect) return <ConnectSource url={connect} onConnect={reload} />;
  return (
    <section
      className={cn(
        'flex min-h-0 flex-col rounded-2xl bg-card p-2 ring-1 ring-inset ring-line',
        manage && 'max-md:hidden',
      )}
    >
      <div className="mb-1 flex shrink-0 items-center gap-2 border-b border-line pb-2 pt-1">
        <div className="flex shrink-0 items-baseline gap-2 px-1">
          <strong className="hidden text-sm md:inline">{hotName(hotSource(id)!)}</strong>
          <span className="text-xs text-muted">{t('hot.top', { n: matches?.length ?? 0 })}</span>
        </div>
        <label className="ml-auto flex h-8 min-w-0 max-w-52 flex-1 items-center gap-1.5 rounded-lg bg-field px-2 text-muted focus-within:ring-2 focus-within:ring-accent/40">
          <Search size={14} className="shrink-0" />
          <input
            type="search"
            aria-label={t('hot.search')}
            placeholder={t('hot.search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none"
          />
        </label>
        <button
          disabled={loading}
          onClick={reload}
          className="flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] text-muted hover:bg-hover hover:text-fg"
        >
          <RefreshCw size={12} className={cn(loading && 'animate-spin')} />
          {t('common.refresh')}
        </button>
      </div>
      {items && error && (
        <p role="status" className="text-xs text-muted">
          {t('feed.cached')}
        </p>
      )}
      {!matches ? (
        <p className="py-16 text-center text-[13px] text-muted">
          {error ? t('hot.failed') : <RefreshCw size={18} className="mx-auto animate-spin" />}
        </p>
      ) : (
        <ol
          key={id + ':' + term}
          className="scroll-thin min-h-0 overflow-y-auto overscroll-contain max-md:max-h-[60vh]"
        >
          {!matches.length && (
            <li className="py-16 text-center text-[13px] text-muted">{t('hot.empty')}</li>
          )}
          {matches.map(({ item: it, rank: i }) => (
            <li key={it.url + i} className="flex items-center rounded-[10px] hover:bg-hover">
              <a
                href={it.url}
                target={newTab ? '_blank' : undefined}
                rel="noopener noreferrer"
                className="flex min-w-0 flex-1 items-center gap-3 px-2 py-2.5 text-[13.5px]"
              >
                <span
                  className={cn(
                    'grid size-5 shrink-0 place-items-center rounded-md text-xs font-semibold tabular-nums',
                    i < 3 ? 'text-white' : 'bg-soft text-muted',
                    ['bg-[#e44a40]', 'bg-[#eb703c]', 'bg-[#bc8023]'][i],
                  )}
                >
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 break-words">{it.title}</span>
                {it.hot ? (
                  <span className="shrink-0 text-xs text-muted tabular-nums">{fmtHot(it.hot)}</span>
                ) : null}
              </a>
              <SaveForLater url={it.url} title={it.title} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
