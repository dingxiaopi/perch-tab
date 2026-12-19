import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { AnimatePresence, m as motion } from 'motion/react';
import {
  Command,
  ArrowUpRight,
  ChevronDown,
  Clock3,
  CornerDownLeft,
  Globe,
  Search,
  Settings2,
  X,
} from 'lucide-react';
import { Kbd } from '@/components/ui/controls';
import { brandPath } from '@/lib/icons';
import { allSites } from '@/lib/layout';
import {
  BUILTIN_ENGINES,
  buildSearchUrl,
  engineFromPrefix,
  fetchSuggestions,
  type SearchEngine,
} from '@/lib/search';
import { pinyinIndex } from '@/lib/pinyin';
import { usePinyinReady } from '@/lib/usePinyin';
import { hostOf, looksLikeUrl, normalizeUrl } from '@/lib/url';
import { cn } from '@/lib/utils';
import { useData } from '@/store/data';
import { useDesktop } from '@/store/desktop';
import { useSettings } from '@/store/settings';
import type { SiteItem } from '@/store/types';
import { useUI } from '@/store/ui';
import { openUrl } from './actions';
import { SiteIcon } from './SiteIcon';
import { t } from '@/i18n';

export interface SearchHandle {
  focus: () => void;
}

type Entry =
  | { kind: 'url'; url: string }
  | { kind: 'site'; site: SiteItem }
  | { kind: 'suggest'; text: string }
  | { kind: 'history'; text: string };

export function useEngines() {
  const custom = useSettings((s) => s.customEngines);
  return useMemo(() => [...BUILTIN_ENGINES, ...custom], [custom]);
}

export const SearchBox = forwardRef<SearchHandle>(function SearchBox(_, ref) {
  const inputRef = useRef<HTMLInputElement>(null);
  const engines = useEngines();
  const engineId = useSettings((s) => s.engine);
  const suggestOn = useSettings((s) => s.suggest);
  const historyOn = useSettings((s) => s.searchHistory);
  const newTab = useSettings((s) => s.searchNewTab);
  const history = useData((s) => s.history);
  const groups = useDesktop((s) => s.groups);
  const focused = useUI((s) => s.searchFocused);

  const [q, setQ] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const pinyinReady = usePinyinReady(q.length > 0);
  const [active, setActive] = useState(-1);
  const [enginePicker, setEnginePicker] = useState(false);
  const engine = engines.find((e) => e.id === engineId) ?? engines[0]!;

  useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }), []);

  // 联想词：防抖 + 竞态保护
  useEffect(() => {
    const query = q.trim();
    if (!suggestOn || !query || looksLikeUrl(query)) return setSuggestions([]);
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      fetchSuggestions(query, ctrl.signal)
        .then((list) => !ctrl.signal.aborted && setSuggestions(list.filter((x) => x !== query)))
        .catch(() => {});
    }, 140);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q, suggestOn]);

  const entries = useMemo<Entry[]>(() => {
    const query = q.trim().toLowerCase();
    if (!query)
      return historyOn ? history.slice(0, 8).map((text) => ({ kind: 'history', text })) : [];
    const out: Entry[] = [];
    if (looksLikeUrl(query)) {
      const url = normalizeUrl(q);
      if (url) out.push({ kind: 'url', url });
    }
    const seen = new Set<string>();
    for (const site of allSites(groups)) {
      if (out.length >= 3) break;
      const key = site.url;
      if (seen.has(key)) continue;
      if (
        site.name.toLowerCase().includes(query) ||
        hostOf(site.url).includes(query) ||
        (query.length > 1 && pinyinIndex(query, site.name) !== null)
      ) {
        seen.add(key);
        out.push({ kind: 'site', site });
      }
    }
    for (const text of suggestions) out.push({ kind: 'suggest', text });
    return out;
  }, [q, suggestions, history, historyOn, groups, pinyinReady]);

  useEffect(() => setActive(-1), [entries]);

  const go = (url: string) => openUrl(url, newTab);

  const runSearch = (text: string, eng: SearchEngine = engine) => {
    const query = text.trim();
    if (!query) return;
    if (historyOn) useData.getState().pushHistory(query);
    go(buildSearchUrl(eng, query));
  };

  const activate = (e: Entry) => {
    if (e.kind === 'url') go(e.url);
    else if (e.kind === 'site') go(e.site.url);
    else runSearch(e.text);
  };

  const submit = () => {
    if (active >= 0 && entries[active]) return activate(entries[active]!);
    const query = q.trim();
    if (!query) return;
    if (looksLikeUrl(query)) {
      const url = normalizeUrl(query);
      if (url) return go(url);
    }
    runSearch(query);
  };

  const cycleEngine = (dir: 1 | -1) => {
    const i = engines.findIndex((x) => x.id === engine.id);
    const next = engines[(i + dir + engines.length) % engines.length]!;
    useSettings.getState().set('engine', next.id);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Tab') {
      e.preventDefault();
      cycleEngine(e.shiftKey ? -1 : 1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => (entries.length ? (a + 1) % entries.length : -1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (entries.length ? (a <= 0 ? entries.length - 1 : a - 1) : -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      if (enginePicker) setEnginePicker(false);
      else if (q) setQ('');
      else inputRef.current?.blur();
    }
  };

  const showDropdown = focused && (enginePicker || entries.length > 0);

  return (
    <div
      data-tour="search"
      className="relative z-30 w-full max-w-[620px]"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          useUI.getState().setSearchFocused(false);
          setEnginePicker(false);
        }
      }}
    >
      <motion.form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        // 聚焦时保持毛玻璃，只稍微提亮 + 细白边 + 柔和阴影，不切换成白底、不放大
        className={cn(
          'glass flex h-[52px] items-center gap-1 rounded-full pl-1.5 pr-2 text-white transition-[background,box-shadow] duration-300',
          focused
            ? 'bg-white/26 shadow-[0_12px_40px_-14px_rgb(0_0_0/0.45),inset_0_0_0_1px_rgb(255_255_255/0.45)]'
            : 'bg-white/18 hover:bg-white/24',
        )}
      >
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            inputRef.current?.focus();
            setEnginePicker((v) => !v);
          }}
          className={cn(
            'flex h-10 shrink-0 items-center gap-1 rounded-full pl-2 pr-1.5 transition-colors',
            'hover:bg-white/10',
          )}
          aria-label={t('search.engineLabel', { name: engine.name })}
          title={
            engine.keys
              ? t('search.engineTitleKey', { name: engine.name, key: engine.keys[0]! })
              : t('search.engineTitle', { name: engine.name })
          }
        >
          {/* 切换引擎时轻轻弹一下，给出明确反馈 */}
          <motion.span
            key={engine.id}
            initial={{ scale: 0.5, opacity: 0, rotate: -20 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 600, damping: 24 }}
            className="flex"
          >
            <EngineIcon engine={engine} size={24} />
          </motion.span>
          <ChevronDown
            size={14}
            className={cn('opacity-50 transition-transform', enginePicker && 'rotate-180')}
          />
        </button>
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => {
            const v = e.target.value;
            if (v.startsWith('/') && !(e.nativeEvent as InputEvent).isComposing) {
              inputRef.current?.blur();
              setQ('');
              useUI.getState().openModal({ type: 'palette', query: v.slice(1) });
              return;
            }
            // 「gh 」「bd 」等前缀 + 空格：快速切换引擎
            const hit = (e.nativeEvent as InputEvent).isComposing
              ? null
              : engineFromPrefix(v, engines);
            if (hit) {
              useSettings.getState().set('engine', hit.engine.id);
              setQ(hit.rest);
            } else setQ(v);
            setEnginePicker(false);
          }}
          onFocus={() => useUI.getState().setSearchFocused(true)}
          onKeyDown={onKeyDown}
          placeholder={t('search.placeholder', { name: engine.name })}
          spellCheck={false}
          autoComplete="off"
          className={cn(
            'h-full min-w-0 flex-1 bg-transparent px-1.5 text-[16px] outline-none',
            focused ? 'placeholder:text-white/55' : 'placeholder:text-white/70',
          )}
          aria-label={t('common.search')}
        />
        {!q && (
          <button
            type="button"
            title={t('menu.palette')}
            aria-label={t('menu.palette')}
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-white/75 hover:bg-white/15"
            onClick={() => useUI.getState().openModal({ type: 'palette' })}
          >
            <Command size={16} />
          </button>
        )}
        {q && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setQ('');
              inputRef.current?.focus();
            }}
            className="flex size-8 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
            aria-label={t('common.clear')}
          >
            <X size={16} />
          </button>
        )}
        <button
          type="submit"
          className={cn(
            'flex size-9 items-center justify-center rounded-full transition-colors',
            'text-white/85 hover:bg-white/10',
          )}
          aria-label={t('common.search')}
        >
          <Search size={19} />
        </button>
      </motion.form>

      <AnimatePresence>
        {showDropdown && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="panel absolute inset-x-0 top-[calc(100%+10px)] origin-top overflow-hidden rounded-[22px] p-2"
            onMouseDown={(e) => e.preventDefault()}
          >
            {enginePicker ? (
              <EnginePicker
                engines={engines}
                current={engine.id}
                onPick={(id) => {
                  useSettings.getState().set('engine', id);
                  setEnginePicker(false);
                  inputRef.current?.focus();
                }}
              />
            ) : (
              <EntryList
                entries={entries}
                active={active}
                query={q}
                onHover={setActive}
                onPick={activate}
                onRemoveHistory={(q) => useData.getState().removeHistory(q)}
              />
            )}
            <div className="mt-1 flex items-center gap-3 border-t border-line px-3 pb-1 pt-2 text-[11.5px] text-faint">
              <span className="flex items-center gap-1">
                <Kbd>Tab</Kbd> {t('search.switchEngine')}
              </span>
              <span className="flex items-center gap-1">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd> {t('search.choose')}
              </span>
              <span className="flex items-center gap-1">
                <Kbd>
                  <CornerDownLeft size={10} />
                </Kbd>
                {t('common.search')}
              </span>
              {!q && history.length > 0 && historyOn && (
                <button
                  className="ml-auto hover:text-muted"
                  onClick={() => useData.getState().clearHistory()}
                >
                  {t('search.clearHistory')}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

function EntryList({
  entries,
  active,
  query,
  onHover,
  onPick,
  onRemoveHistory,
}: {
  entries: Entry[];
  active: number;
  query: string;
  onHover: (i: number) => void;
  onPick: (e: Entry) => void;
  onRemoveHistory: (t: string) => void;
}) {
  return (
    <ul role="listbox" className="max-h-[360px] overflow-y-auto scroll-thin">
      {entries.map((e, i) => (
        <li
          key={`${e.kind}-${i}`}
          role="option"
          aria-selected={i === active}
          onMouseEnter={() => onHover(i)}
          onClick={() => onPick(e)}
          className={cn(
            'group flex h-10 cursor-default items-center gap-3 rounded-xl px-3 text-[14px] text-fg',
            i === active && 'bg-hover',
          )}
        >
          {e.kind === 'url' && (
            <>
              <Globe size={16} className="text-accent" />
              <span className="truncate">
                {t('search.openUrl')} <span className="font-medium">{e.url}</span>
              </span>
              <ArrowUpRight size={14} className="ml-auto text-faint" />
            </>
          )}
          {e.kind === 'site' && (
            <>
              <span className="size-[22px] shrink-0" style={{ ['--radius' as string]: '28%' }}>
                <SiteIcon name={e.site.name} url={e.site.url} icon={e.site.icon} />
              </span>
              <span className="truncate font-medium">{e.site.name}</span>
              <span className="truncate text-[12.5px] text-faint">{hostOf(e.site.url)}</span>
              <span className="ml-auto shrink-0 rounded-md bg-soft px-1.5 py-0.5 text-[11px] text-muted">
                {t('search.mySites')}
              </span>
            </>
          )}
          {e.kind === 'suggest' && (
            <>
              <Search size={15} className="shrink-0 text-faint" />
              <Highlight text={e.text} query={query} />
            </>
          )}
          {e.kind === 'history' && (
            <>
              <Clock3 size={15} className="shrink-0 text-faint" />
              <span className="truncate">{e.text}</span>
              <button
                aria-label={t('search.removeHistory')}
                onClick={(ev) => {
                  ev.stopPropagation();
                  onRemoveHistory(e.text);
                }}
                className="ml-auto hidden size-6 items-center justify-center rounded-md text-faint hover:bg-hover hover:text-fg group-hover:flex"
              >
                <X size={13} />
              </button>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

/** 联想词中，用户已输入的部分正常显示，补全部分加粗 */
function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (q && text.toLowerCase().startsWith(q.toLowerCase())) {
    return (
      <span className="truncate">
        {text.slice(0, q.length)}
        <span className="font-semibold">{text.slice(q.length)}</span>
      </span>
    );
  }
  return <span className="truncate">{text}</span>;
}

function EnginePicker({
  engines,
  current,
  onPick,
}: {
  engines: SearchEngine[];
  current: string;
  onPick: (id: string) => void;
}) {
  return (
    <div className="p-1">
      <div className="grid grid-cols-4 gap-1 sm:grid-cols-6">
        {engines.map((e) => (
          <button
            key={e.id}
            onClick={() => onPick(e.id)}
            className={cn(
              'flex flex-col items-center gap-1.5 rounded-xl px-1 py-2.5 text-[12px] text-fg transition-colors hover:bg-hover',
              e.id === current && 'bg-accent-soft',
            )}
          >
            <EngineIcon engine={e} size={30} />
            <span className="max-w-full truncate">{e.name}</span>
            {e.keys && (
              <span className="-mt-1 font-mono text-[10px] leading-none text-faint">
                {e.keys[0]}
              </span>
            )}
          </button>
        ))}
        <button
          onClick={() => useUI.getState().openModal({ type: 'settings', tab: 'search' })}
          className="flex flex-col items-center gap-1.5 rounded-xl px-1 py-2.5 text-[12px] text-muted transition-colors hover:bg-hover"
        >
          <span className="flex size-[30px] items-center justify-center rounded-[9px] bg-soft">
            <Settings2 size={16} />
          </span>
          {t('common.manage')}
        </button>
      </div>
      <p className="px-2 pb-1 pt-1.5 text-[11.5px] text-faint">{t('search.prefixTip')}</p>
    </div>
  );
}

export function EngineIcon({ engine, size }: { engine: SearchEngine; size: number }) {
  const path = brandPath(engine.slug);
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-[30%] text-white shadow-[inset_0_0_0_0.5px_rgb(255_255_255/0.2)]"
      style={{ width: size, height: size, background: engine.color }}
    >
      {path ? (
        <svg
          viewBox="0 0 24 24"
          fill="#fff"
          style={{ width: size * 0.56, height: size * 0.56 }}
          aria-hidden
        >
          <path d={path} />
        </svg>
      ) : (
        <span className="font-semibold" style={{ fontSize: size * 0.46 }}>
          {engine.name.charAt(0)}
        </span>
      )}
    </span>
  );
}
