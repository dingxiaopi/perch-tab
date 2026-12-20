import {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, m as motion } from 'motion/react';
import {
  Check,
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
  engineFromPrefix,
  fetchSuggestions,
  type SearchEngine,
} from '@/lib/search';
import { pinyinIndex } from '@/lib/pinyin';
import { usePinyinReady } from '@/lib/usePinyin';
import { hostOf, looksLikeUrl, normalizeUrl } from '@/lib/url';
import { cn, isExtension } from '@/lib/utils';
import { useData } from '@/store/data';
import { useDesktop } from '@/store/desktop';
import { useSettings } from '@/store/settings';
import type { SiteItem } from '@/store/types';
import { useUI } from '@/store/ui';
import { isMac, openSearch, openUrl } from './actions';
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
  return useMemo(() => (isExtension ? BUILTIN_ENGINES : [...BUILTIN_ENGINES, ...custom]), [custom]);
}

export const SearchBox = forwardRef<SearchHandle>(function SearchBox(_, ref) {
  const panelId = useId();
  const [compact, setCompact] = useState(() => matchMedia('(max-width: 479px)').matches);
  useEffect(() => {
    const media = matchMedia('(max-width: 479px)');
    const update = () => setCompact(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const engines = useEngines();
  const engineId = useSettings((s) => s.engine);
  const suggestOn = useSettings((s) => s.suggest);
  const historyOn = useSettings((s) => s.searchHistory);
  const newTab = useSettings((s) => s.searchNewTab);
  const history = useData((s) => s.history);
  const groups = useDesktop((s) => s.groups);
  const focused = useUI((s) => s.searchFocused);

  const [q, setQ] = useState('');
  const [suggestions, setSuggestions] = useState<{ query: string; items: string[] } | null>(null);
  const pinyinReady = usePinyinReady(q.length > 0);
  const [active, setActive] = useState(-1);
  // 方向键只预选引擎，确认前不改用户的默认引擎。
  const [engineCursor, setEngineCursor] = useState<number | null>(null);
  const enginePicker = engineCursor !== null;
  const cursor = engineCursor ?? active;
  const activeId = cursor < 0 ? undefined : panelId + '-' + cursor;
  const engine = engines.find((e) => e.id === engineId) ?? engines[0]!;

  useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }), []);

  // 联想词：防抖 + 竞态保护
  useEffect(() => {
    const query = q.trim();
    if (isExtension || !suggestOn || !query || looksLikeUrl(query)) return setSuggestions(null);
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      fetchSuggestions(query, ctrl.signal)
        .then(
          (list) =>
            !ctrl.signal.aborted &&
            setSuggestions({ query, items: list.filter((x) => x !== query) }),
        )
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
    if (suggestions?.query === q.trim()) {
      for (const text of suggestions.items) out.push({ kind: 'suggest', text });
    }
    return out;
  }, [q, suggestions, history, historyOn, groups, pinyinReady]);

  useEffect(() => setActive(-1), [entries]);

  // 滚动较短的下拉面板时，键盘选中的条目也应留在视口内。
  useEffect(() => {
    if (focused && activeId)
      document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [activeId, focused, enginePicker]);

  const go = (url: string) => openUrl(url, newTab);

  const runSearch = (text: string, eng: SearchEngine = engine) => {
    const query = text.trim();
    if (!query) return;
    if (historyOn) useData.getState().pushHistory(query);
    openSearch(eng, query, newTab);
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

  const toggleEngines = () => {
    inputRef.current?.focus();
    setActive(-1);
    setEngineCursor(enginePicker ? null : engines.indexOf(engine));
  };
  const pickEngine = (id: string) => {
    useSettings.getState().set('engine', id);
    setEngineCursor(null);
    setActive(-1);
    inputRef.current?.focus();
  };
  const cycleEngine = (dir: 1 | -1) => {
    const i = engines.findIndex((x) => x.id === engine.id);
    const next = (i + dir + engines.length) % engines.length;
    useSettings.getState().set('engine', engines[next]!.id);
    if (enginePicker) setEngineCursor(next);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Tab') {
      e.preventDefault();
      cycleEngine(e.shiftKey ? -1 : 1);
    } else if (e.altKey && e.key === 'ArrowDown') {
      e.preventDefault();
      toggleEngines();
    } else if (enginePicker && e.key.startsWith('Arrow')) {
      e.preventDefault();
      const grid = searchRef.current?.querySelector<HTMLElement>('[data-engines]');
      if (!grid) return;
      const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      const count = engines.length;
      // 自定义引擎可能只占末行的一部分，纵向移动时始终沿同一列循环。
      if (e.key === 'ArrowDown') {
        const next = engineCursor + columns;
        setEngineCursor(next < count ? next : engineCursor % columns);
      } else if (e.key === 'ArrowUp') {
        const last = engineCursor + Math.floor((count - 1 - engineCursor) / columns) * columns;
        setEngineCursor(engineCursor >= columns ? engineCursor - columns : last);
      } else {
        const step = e.key === 'ArrowRight' ? 1 : -1;
        setEngineCursor((engineCursor + step + count) % count);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => (entries.length ? (a + 1) % entries.length : -1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (entries.length ? (a <= 0 ? entries.length - 1 : a - 1) : -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (enginePicker) pickEngine((engines[engineCursor] ?? engine).id);
      else submit();
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      if (enginePicker) setEngineCursor(null);
      else if (q) setQ('');
      else inputRef.current?.blur();
    }
  };

  const showClearHistory = !q && historyOn && history.length > 0;
  const showDropdown = focused && (enginePicker || entries.length > 0);

  useEffect(() => {
    const root = searchRef.current;
    if (!showDropdown || !root) return;
    const measure = () => {
      const bottom = root.getBoundingClientRect().bottom;
      root.style.setProperty(
        '--search-room',
        Math.max(72, window.innerHeight - bottom - 20) + 'px',
      );
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [showDropdown]);

  return (
    <div
      ref={searchRef}
      data-tour="search"
      className="relative z-30 w-full max-w-[536px]"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          useUI.getState().setSearchFocused(false);
          setEngineCursor(null);
          setActive(-1);
        }
      }}
    >
      <motion.form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        // 聚焦时保持毛玻璃，只稍微提亮 + 细白边 + 柔和阴影，不切换成白底、不放大
        className="search-bar glass flex h-[46px] items-center gap-1 rounded-full pl-1.5 pr-1.5 max-sm:h-11 max-sm:gap-0.5 text-white"
        data-focused={focused || undefined}
      >
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={toggleEngines}
          aria-keyshortcuts="Alt+ArrowDown"
          className={cn(
            'flex h-9 shrink-0 items-center gap-1 rounded-full pl-1.5 pr-1.5 max-sm:gap-0.5 max-sm:px-1 transition-colors',
            'hover:bg-white/10',
          )}
          aria-expanded={focused && enginePicker}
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
            <EngineIcon engine={engine} size={23} />
          </motion.span>
          <ChevronDown
            size={13}
            className={cn('opacity-80 transition-transform', enginePicker && 'rotate-180')}
          />
        </button>
        <span className="mr-1 h-4 w-px bg-white/25 max-sm:hidden" aria-hidden />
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
            setEngineCursor(null);
          }}
          onFocus={() => useUI.getState().setSearchFocused(true)}
          onKeyDown={onKeyDown}
          placeholder={
            compact
              ? t('search.compactPlaceholder')
              : t('search.placeholder', { name: engine.name })
          }
          aria-autocomplete="list"
          aria-controls={showDropdown ? panelId : undefined}
          aria-activedescendant={showDropdown ? activeId : undefined}
          spellCheck={false}
          autoComplete="off"
          className={cn(
            'h-full min-w-0 flex-1 bg-transparent px-1 text-[15px] max-sm:text-sm outline-none text-ellipsis focus:text-clip',
            focused ? 'placeholder:text-white/70' : 'placeholder:text-white/85',
          )}
          aria-label={t('common.search')}
        />
        {!q && (
          <button
            type="button"
            title={t('menu.palette')}
            aria-label={t('menu.palette')}
            className="search-shortcut flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-medium text-white/85 transition-colors hover:bg-white/20 sm:h-[21px] sm:w-auto sm:rounded-md sm:border sm:border-white/20 sm:bg-white/10 sm:px-1.5"
            onClick={() => useUI.getState().openModal({ type: 'palette' })}
          >
            <Command size={15} className="sm:hidden" />
            <span className="max-sm:hidden">{isMac ? '⌘ K' : 'Ctrl K'}</span>
          </button>
        )}
        {q && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setQ('');
              setEngineCursor(null);
              inputRef.current?.focus();
            }}
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
            aria-label={t('common.clear')}
          >
            <X size={16} />
          </button>
        )}
        <button
          type="submit"
          className={cn(
            'flex size-[34px] shrink-0 items-center justify-center rounded-full transition-colors',
            'text-white/95 hover:bg-white/15',
          )}
          aria-label={t('common.search')}
        >
          <Search size={17} />
        </button>
      </motion.form>

      <AnimatePresence>
        {showDropdown && (
          <motion.div
            id={panelId}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="panel search-dropdown scroll-thin absolute inset-x-0 top-[calc(100%+8px)] max-h-[var(--search-room,55vh)] origin-top overflow-y-auto overscroll-contain rounded-[19px] p-1.5"
            onMouseDown={(e) => e.preventDefault()}
          >
            {enginePicker ? (
              <EnginePicker
                engines={engines}
                current={engine.id}
                panelId={panelId}
                cursor={engineCursor}
                onPick={pickEngine}
              />
            ) : (
              <EntryList
                panelId={panelId}
                entries={entries}
                active={active}
                query={q}
                onHover={setActive}
                onPick={activate}
                onRemoveHistory={(q) => useData.getState().removeHistory(q)}
              />
            )}
            {!enginePicker && (
              <div
                className={cn(
                  'mt-1 flex flex-wrap items-center gap-3 border-t border-line px-3 pb-1 pt-2 text-[11.5px] text-muted max-sm:px-2 max-sm:[&>span]:hidden',
                  !showClearHistory && 'max-sm:hidden',
                )}
              >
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
                {showClearHistory && (
                  <button
                    className="ml-auto hover:text-fg"
                    onClick={() => useData.getState().clearHistory()}
                  >
                    {t('search.clearHistory')}
                  </button>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

function EntryList({
  panelId,
  entries,
  active,
  query,
  onHover,
  onPick,
  onRemoveHistory,
}: {
  panelId: string;
  entries: Entry[];
  active: number;
  query: string;
  onHover: (i: number) => void;
  onPick: (e: Entry) => void;
  onRemoveHistory: (t: string) => void;
}) {
  return (
    <ul
      role="listbox"
      className="scroll-thin max-h-[min(360px,var(--search-room))] overflow-y-auto"
    >
      {entries.map((e, i) => (
        <li
          id={panelId + '-' + i}
          key={`${e.kind}-${i}`}
          role="option"
          aria-selected={i === active}
          onMouseMove={() => onHover(i)}
          onClick={() => onPick(e)}
          className={cn(
            'group flex h-10 cursor-default items-center gap-2.5 rounded-[13px] px-3 text-sm max-sm:gap-2 max-sm:px-2 text-fg',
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
                className="ml-auto flex size-7 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-hover hover:text-fg [@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 group-aria-selected:opacity-100"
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
  panelId,
  cursor,
  engines,
  current,
  onPick,
}: {
  panelId: string;
  cursor: number;
  engines: SearchEngine[];
  current: string;
  onPick: (id: string) => void;
}) {
  return (
    <div className="p-1">
      <div data-engines className="grid grid-cols-3 gap-1 min-[480px]:grid-cols-4 md:grid-cols-6">
        {engines.map((e, i) => (
          <button
            key={e.id}
            id={panelId + '-' + i}
            title={e.name}
            aria-pressed={e.id === current}
            onClick={() => onPick(e.id)}
            className={cn(
              'relative flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-2 max-sm:py-1.5 text-[12px] font-medium transition-colors',
              e.id === current ? 'bg-accent-soft text-accent' : 'text-fg hover:bg-hover',
              cursor === i && e.id !== current && 'bg-hover ring-1 ring-inset ring-accent',
            )}
          >
            {e.id === current && (
              <Check className="absolute right-1 top-1" size={13} strokeWidth={2.5} />
            )}
            <EngineIcon engine={e} size={27} />
            <span
              className={cn(
                'max-w-full truncate',
                e.name.length > 9 && 'text-[11px] tracking-tight',
              )}
            >
              {e.name}
            </span>
            {e.keys && (
              <span className="font-mono text-[11px] leading-none text-muted">{e.keys[0]}</span>
            )}
          </button>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2 border-t border-line pl-2 pt-2 text-xs text-muted">
        <p className="flex-1">{t('search.prefixTip')}</p>
        <button
          onClick={() => useUI.getState().openModal({ type: 'settings', tab: 'search' })}
          className="flex shrink-0 items-center gap-1.5 rounded-lg bg-soft px-2.5 py-1.5 font-medium text-fg transition-colors hover:bg-hover"
        >
          <Settings2 size={14} />
          {t('common.manage')}
        </button>
      </div>
    </div>
  );
}

export function EngineIcon({ engine, size }: { engine: SearchEngine; size: number }) {
  if (engine.id === 'browser') return <Globe size={size - 2} strokeWidth={1.7} />;
  const path = brandPath(engine.slug);
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-[30%] text-white shadow-[inset_0_0_0_0.5px_rgb(255_255_255/0.2)]"
      style={{ width: size, height: size, background: engine.color }}
    >
      {engine.slug === 'microsoftbing' && !path ? (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          width={size * 0.7}
          height={size * 0.7}
          aria-hidden
        >
          <path d="M5 2.2a1 1 0 0 1 1.4-.9l4 1.9c.9.4 1.4 1.2 1.4 2.2v8.2L5 17.3Z" />
          <path
            d="m13.3 8.3 5.8 3.1c2.4 1.3 2.5 4.6.1 6L11 22.1a4.1 4.1 0 0 1-5.6-2.7l10.9-6.1Z"
            opacity=".88"
          />
        </svg>
      ) : path ? (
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
