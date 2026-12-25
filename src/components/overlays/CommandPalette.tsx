/**
 * 命令面板（⌘K / Ctrl K）：一个输入框搞定「找网站、切分组、执行操作、直接搜索」。
 * 全键盘：↑↓ 选择，Enter 执行，⌘/Ctrl+Enter 新标签页打开，Esc 关闭。
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { m as motion } from 'motion/react';
import {
  ArrowRightLeft,
  BookOpen,
  CalendarCheck,
  CalendarPlus,
  Calculator,
  ListTodo,
  PanelsTopLeft,
  Timer,
  StickyNote,
  ArrowRight,
  BookMarked,
  CornerDownLeft,
  Globe,
  History,
  ImagePlus,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Moon,
  Pencil,
  Plus,
  Search,
  Settings,
  MonitorPlay,
  Sparkles,
  Shuffle,
  Sun,
  Undo2,
} from 'lucide-react';
import { countdownsFor, useData } from '@/store/data';
import { addQuickTodo } from '@/store/widgetActions';
import { dueLabel, repeatLabel } from '@/components/ui/TodoDue';
import { ymd } from '@/lib/date';
import { parseTodoInput } from '@/lib/todoInput';
import { useProjects } from '@/store/projects';
import { widgetDef, WIDGET_LIST, openWidget, hasDetail } from '@/widgets/registry';
import { startFocus } from '@/lib/focus';
import { calculate } from '@/lib/quickActions';
import { GRADIENTS, rotateWallpaper, dayNumber } from '@/data/wallpapers';
import { bestScore } from '@/lib/fuzzy';
import { usePinyinReady } from '@/lib/usePinyin';
import { hostOf, looksLikeUrl, normalizeUrl } from '@/lib/url';
import { cn, isExtension } from '@/lib/utils';
import { activeGroup, useDesktop } from '@/store/desktop';
import { useSettings } from '@/store/settings';
import type { SiteItem } from '@/store/types';
import { useUI } from '@/store/ui';
import { openSearch, openUrl, setMinimal } from '../shell/actions';
import { GroupIcon } from '../shell/Sidebar';
import { SiteIcon } from '../shell/SiteIcon';
import { EngineIcon, useEngines } from '../shell/SearchBox';
import { Kbd } from '../ui/controls';
import { useEscape, useFocusRestore } from '../ui/Modal';
import { t } from '@/i18n';
import { useTour } from '@/components/shell/Onboarding';

interface Command {
  id: string;
  section: 'local' | 'sites' | 'groups' | 'actions' | 'search';
  title: string;
  subtitle?: string;
  keywords?: string[];
  icon: ReactNode;
  run: (newTab: boolean) => void;
}

const close = () => useUI.getState().closeModal();

function useCommands(): { sites: Command[]; groups: Command[]; actions: Command[] } {
  const groups = useDesktop((s) => s.groups);
  return useMemo(() => {
    const sites: Command[] = [];
    const seen = new Set<string>();
    for (const g of groups) {
      const push = (site: SiteItem, where: string) => {
        if (seen.has(site.url)) return;
        seen.add(site.url);
        sites.push({
          id: site.id,
          section: 'sites',
          title: site.name,
          subtitle: `${hostOf(site.url)} · ${where}`,
          keywords: [hostOf(site.url)],
          icon: (
            <span
              className="block size-7 overflow-hidden"
              style={{ ['--radius' as string]: '28%' }}
            >
              <SiteIcon name={site.name} url={site.url} icon={site.icon} />
            </span>
          ),
          run: (newTab) => openUrl(site.url, newTab || undefined),
        });
      };
      for (const it of g.items) {
        if (it.type === 'site') push(it, g.name);
        else if (it.type === 'folder')
          it.children.forEach((c) => push(c, `${g.name} / ${it.name}`));
      }
    }

    const groupCmds: Command[] = groups.map((g) => ({
      id: `group:${g.id}`,
      section: 'groups',
      title: t('palette.goGroup', { name: g.name }),
      subtitle: t('palette.items', { n: g.items.length }),
      keywords: [g.name],
      icon: <GroupIcon name={g.icon} size={16} />,
      run: () => {
        useDesktop.getState().setActiveGroup(g.id);
        close();
      },
    }));

    const ui = () => useUI.getState();
    const settings = () => useSettings.getState();
    const icon = (I: typeof Plus) => <I size={16} />;
    const actions: Command[] = [
      {
        id: 'a:projects',
        section: 'actions',
        title: t('project.title'),
        keywords: ['收纳', '项目', '标签页', 'projects', 'tabs', 'resume'],
        icon: icon(PanelsTopLeft),
        run: () => ui().openModal({ type: 'projects' }),
      },
      {
        id: 'a:today',
        section: 'actions',
        title: t('today.title'),
        subtitle: t('today.sub'),
        keywords: ['today', 'agenda', 'review', '今天', '日程', '安排', '回顾'],
        icon: icon(CalendarCheck),
        run: () => ui().openModal({ type: 'today' }),
      },
      ...(isExtension
        ? [
            {
              id: 'a:closed',
              section: 'actions',
              title: t('closed.title'),
              subtitle: t('closed.sub'),
              keywords: ['closed', 'reopen', 'restore', 'tabs', '恢复', '标签页', '误关', 'huifu'],
              icon: icon(History),
              run: () => ui().openModal({ type: 'closed' }),
            } satisfies Command,
          ]
        : []),
      {
        id: 'a:calendars',
        section: 'actions',
        title: t('ics.title'),
        keywords: ['ics', 'ical', 'webcal', 'calendar', 'google', 'outlook', '日历', 'rili'],
        icon: icon(CalendarPlus),
        run: () => ui().openModal({ type: 'calendars' }),
      },
      {
        id: 'a:add',
        section: 'actions',
        title: t('menu.addSite'),
        keywords: ['新建', '添加网站', 'add', 'new', 'site', 'tianjia'],
        icon: icon(Plus),
        run: () => ui().openModal({ type: 'site' }),
      },
      {
        id: 'a:batch',
        section: 'actions',
        title: t('batch.title'),
        keywords: ['批量添加网站', '多个网址', '粘贴网址', 'batch', 'bulk', 'paste links'],
        icon: icon(Plus),
        run: () => ui().openModal({ type: 'site', tab: 'batch' }),
      },
      {
        id: 'a:widget',
        section: 'actions',
        title: t('menu.addWidget'),
        keywords: ['widget', '小组件', '添加组件', 'zujian'],
        icon: icon(LayoutGrid),
        run: () => ui().openModal({ type: 'widgets' }),
      },
      {
        id: 'a:import',
        section: 'actions',
        title: t('palette.importBookmarks'),
        keywords: ['bookmark', 'shuqian', '收藏夹'],
        icon: icon(BookMarked),
        run: () => ui().openModal({ type: 'import' }),
      },
      {
        id: 'a:migrate',
        section: 'actions',
        title: t('palette.migrate'),
        keywords: [
          'infinity',
          'itab',
          'wetab',
          'migrate',
          'import',
          '迁移',
          '新标签页',
          '备份',
          'qianyi',
        ],
        icon: icon(ArrowRightLeft),
        run: () => ui().openModal({ type: 'migrate' }),
      },
      {
        id: 'a:edit',
        section: 'actions',
        title: t('menu.editHome'),
        subtitle: t('palette.editHomeSub'),
        keywords: ['edit', 'bianji', '整理'],
        icon: icon(Pencil),
        run: () => {
          ui().setEditing(true);
          close();
        },
      },
      {
        id: 'a:minimal',
        section: 'actions',
        title: t(settings().minimal ? 'menu.exitMinimal' : 'menu.minimal'),
        keywords: ['minimal', 'jijian', 'zen'],
        icon: icon(settings().minimal ? Maximize2 : Minimize2),
        run: () => {
          setMinimal(!settings().minimal);
          close();
        },
      },
      {
        id: 'a:theme',
        section: 'actions',
        title: t('palette.toggleTheme'),
        keywords: ['theme', 'dark', 'light', '主题', '深色', '暗色'],
        icon: icon(document.documentElement.dataset.theme === 'dark' ? Sun : Moon),
        run: () => {
          const dark = document.documentElement.dataset.theme === 'dark';
          settings().set('theme', dark ? 'light' : 'dark');
          close();
        },
      },
      {
        id: 'a:shuffle',
        section: 'actions',
        title: t('palette.randomWallpaper'),
        keywords: ['wallpaper', 'bizhi', '背景'],
        icon: icon(Shuffle),
        run: () => {
          const desk = useDesktop.getState();
          const group = activeGroup(desk);
          const s = settings();
          const cur = group.gradient
            ? { type: 'gradient', value: group.gradient }
            : s.wallpaperDaily
              ? rotateWallpaper(
                  s.wallpaper,
                  dayNumber(),
                  s.wallpaperFavoritesOnly ? s.favorites : undefined,
                )
              : s.wallpaper;
          const pool = GRADIENTS.filter((g) => !(cur.type === 'gradient' && cur.value === g.id));
          const pick = pool[Math.floor(Math.random() * pool.length)]!;
          if (group.gradient) desk.updateGroup(group.id, { gradient: pick.id });
          else
            settings().patch({
              wallpaper: { type: 'gradient', value: pick.id },
              wallpaperDaily: false,
            });
          close();
        },
      },
      {
        id: 'a:wallpaper',
        section: 'actions',
        title: t('menu.changeWallpaper'),
        keywords: ['wallpaper', 'bizhi', '背景'],
        icon: icon(ImagePlus),
        run: () => ui().openModal({ type: 'settings', tab: 'wallpaper' }),
      },
      {
        id: 'a:undo',
        section: 'actions',
        title: t('palette.undo'),
        keywords: ['undo', 'chexiao'],
        icon: icon(Undo2),
        run: () => {
          close();
          ui().toast(t(useDesktop.getState().undo() ? 'common.undone' : 'common.nothingToUndo'));
        },
      },
      {
        id: 'a:studio',
        section: 'actions',
        title: t('studio.title'),
        keywords: [
          '自由布局',
          '桌面模板',
          '定时切换',
          '配色',
          'layout',
          'templates',
          'scene',
          'schedule',
        ],
        icon: icon(Sparkles),
        run: () => ui().openModal({ type: 'settings', tab: 'studio' }),
      },
      {
        id: 'a:settings',
        section: 'actions',
        title: t('palette.openSettings'),
        keywords: ['settings', 'shezhi', '偏好'],
        icon: icon(Settings),
        run: () => ui().openModal({ type: 'settings' }),
      },
      {
        id: 'a:tour',
        section: 'actions',
        title: t('tour.replay'),
        keywords: ['guide', 'tour', 'help', 'yindao', '引导', '帮助', '教程'],
        icon: icon(Sparkles),
        run: () => setTimeout(() => useTour.getState().start(), 200),
      },
      {
        id: 'a:standby',
        section: 'actions',
        title: t('menu.standby'),
        keywords: ['standby', 'screensaver', 'daiji', '待机', '屏保', '时钟'],
        icon: icon(MonitorPlay),
        // 等命令面板关闭后再进入，免得回车这次按键直接把待机关掉
        run: () => setTimeout(() => ui().setStandby(true), 200),
      },
    ];
    return { sites, groups: groupCmds, actions };
  }, [groups]);
}

function useLocalCommands() {
  const reading = useData((s) => s.reading);
  const legacyCountdowns = useData((s) => s.countdowns);
  const countdowns = useData((s) => s.countdownsByWidget);
  const todos = useData((s) => s.todos);
  const notes = useData((s) => s.notes);
  const groups = useDesktop((s) => s.groups);
  const projects = useProjects((s) => s.items);
  return useMemo(() => {
    const list: Command[] = [];
    for (const item of reading)
      list.push({
        id: 'reading:' + item.url,
        section: 'local',
        title: item.title,
        subtitle: t('reading.title') + ' · ' + hostOf(item.url),
        icon: <BookOpen size={16} />,
        keywords: [item.url],
        run: (newTab) => openUrl(item.url, newTab || undefined),
      });
    for (const p of projects)
      list.push({
        id: 'project:' + p.id,
        section: 'local',
        title: p.name || t('project.untitled'),
        subtitle: t('project.short'),
        icon: <PanelsTopLeft size={16} />,
        keywords: [p.next, p.note ?? '', ...p.links.flatMap((l) => [l.title, l.url])],
        run: () => useUI.getState().openModal({ type: 'projects', projectId: p.id }),
      });
    for (const todo of todos)
      list.push({
        id: 'todo:' + todo.id,
        section: 'local',
        title: todo.text,
        keywords: todo.steps?.map((x) => x.text),
        subtitle: t('widget.todo.name'),
        icon: <ListTodo size={16} />,
        run: () => openWidget('todo', todo.id),
      });
    const found = new Set<string>();
    for (const group of groups)
      for (const item of group.items) {
        if (item.type !== 'widget') continue;
        const def = widgetDef(item.kind);
        found.add(item.kind);
        const dates =
          item.kind === 'countdown'
            ? countdownsFor(
                { countdowns: legacyCountdowns, countdownsByWidget: countdowns },
                item.id,
              )
            : undefined;
        const note = item.kind === 'notes' ? notes[item.id]?.text : undefined;
        list.push({
          id: 'widget:' + item.id,
          section: 'local',
          title: item.name || note || dates?.map((x) => x.title).join(' · ') || def.name,
          subtitle: note || dates?.length ? def.name + ' · ' + group.name : group.name,
          keywords: [
            item.kind,
            def.name,
            note ?? '',
            ...(dates?.flatMap((x) => [x.title, x.date]) ?? []),
          ],
          icon: note ? <StickyNote size={16} /> : <def.icon size={16} />,
          run: () => {
            if (hasDetail(def)) openWidget(item.kind, item.id);
            else {
              close();
              useSettings.getState().set('minimal', false);
              useDesktop.getState().setActiveGroup(group.id);
              requestAnimationFrame(() =>
                Array.from(document.querySelectorAll<HTMLElement>('[data-tile-id]'))
                  .find((el) => el.dataset.tileId === item.id)
                  ?.scrollIntoView({ block: 'center' }),
              );
            }
          },
        });
      }
    const standalone = WIDGET_LIST.filter((def) => def.standalone).map((def) => def.kind);
    for (const kind of ['pomodoro', 'todo', 'calendar', 'reading', ...standalone])
      if (!found.has(kind)) {
        const def = widgetDef(kind);
        list.push({
          id: 'tool:' + kind,
          section: 'local',
          title: def.name,
          keywords: [kind, t(`widgets.cat.${def.category}`)],
          icon: <def.icon size={16} />,
          run: () => openWidget(kind, kind),
        });
      }
    return list;
  }, [todos, notes, groups, projects, reading, countdowns, legacyCountdowns]);
}

export function CommandPalette({ query: initial }: { query?: string }) {
  const local = useLocalCommands();
  const ref = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState(initial ?? '');
  const [active, setActive] = useState(0);
  const { sites, groups, actions } = useCommands();
  const engines = useEngines();
  const engineId = useSettings((s) => s.engine);
  const engine = engines.find((e) => e.id === engineId) ?? engines[0]!;
  useEscape(close);
  useFocusRestore(ref);

  const pinyinReady = usePinyinReady();
  const results = useMemo<Command[]>(() => {
    const localOnly = initial !== undefined || q.startsWith('/');
    const query = q.replace(/^\//, '').trim();
    if (!query) {
      // 空查询：常用操作 + 分组 + 前几个网站
      return [...actions.slice(0, 5), ...groups, ...sites.slice(0, 6)];
    }
    const rank = (list: Command[], limit: number) =>
      list
        .map((c) => ({ c, s: bestScore(query, [c.title, ...(c.keywords ?? [])]) }))
        .filter((x): x is { c: Command; s: number } => x.s !== null)
        .sort((a, b) => b.s - a.s)
        .slice(0, limit);

    const out: Command[] = [];
    const task = /^(?:待办|todo)[:：\s]+(.+)$/i.exec(query)?.[1]?.trim();
    const minutes = Number(
      /^(?:专注\s*|focus\s+)?(\d{1,3})\s*(?:分钟|分|m|min|minutes?)$/i.exec(query)?.[1],
    );
    const answer = calculate(query);
    const parsed = task ? parseTodoInput(task) : undefined;
    if (task && parsed)
      out.push({
        id: 'task:new',
        section: 'actions',
        title: t('palette.addTodo', { text: parsed.text }),
        subtitle: [repeatLabel(parsed), dueLabel(parsed, ymd(new Date()))]
          .filter(Boolean)
          .join(' · '),
        icon: <ListTodo size={16} />,
        run: () => {
          addQuickTodo(task);
          close();
          if (!parsed.due) useUI.getState().toast(t('common.saved'));
        },
      });
    if (minutes >= 1 && minutes <= 180)
      out.push({
        id: 'timer:new',
        section: 'actions',
        title: t('palette.focus', { n: minutes }),
        icon: <Timer size={16} />,
        run: () => {
          if (!startFocus(minutes)) useUI.getState().toast(t('project.running'));
          openWidget('pomodoro', 'timer');
        },
      });
    if (answer !== null)
      out.push({
        id: 'calc',
        section: 'actions',
        title: '= ' + answer,
        subtitle: t('palette.calc'),
        icon: <Calculator size={16} />,
        run: async () => {
          try {
            await navigator.clipboard.writeText(answer);
            close();
            useUI.getState().toast(t('common.copied'));
          } catch {
            useUI.getState().toast(t('palette.copyFailed'));
          }
        },
      });
    if (!localOnly && looksLikeUrl(query)) {
      const url = normalizeUrl(query);
      if (url)
        out.push({
          id: 'open-url',
          section: 'search',
          title: t('palette.openUrl', { url }),
          icon: <Globe size={16} />,
          run: (newTab) => openUrl(url, newTab || undefined),
        });
    }
    // 长句里很容易零散地凑齐几个字母，只有这种弱匹配的区块排到后面，别抢走回车
    const mine = rank(local, 6);
    const found = rank(sites, 8);
    // 匹配程度相同时网站排在组件前面：wb 应先出「微博」，而不是「文本工具」
    const tier = (list: { s: number }[]) => Math.ceil((list[0]?.s ?? 0) / 200);
    const siteFirst =
      found.length > 0 && /^(tool|widget):/.test(mine[0]?.c.id ?? '') && tier(found) >= tier(mine);
    const sections = [
      ...(siteFirst ? [found, mine] : [mine, found]),
      rank(groups, 3),
      rank(actions, 5),
    ];
    const strong = (list: { s: number }[]) => Number((list[0]?.s ?? 0) >= 100);
    sections.sort((a, b) => strong(b) - strong(a));
    out.push(...sections.flat().map((x) => x.c));
    if (!localOnly && !task)
      out.push({
        id: 'web-search',
        section: 'search',
        title: t('palette.searchWith', { engine: engine.name, query }),
        icon: (
          <span className="block size-6 overflow-hidden rounded-[7px]">
            <EngineIcon engine={engine} size={24} />
          </span>
        ),
        run: (newTab) => openSearch(engine, query, newTab || undefined),
      });
    return out;
  }, [q, sites, groups, actions, engine, local, initial, pinyinReady]);

  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-idx="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const run = (i: number, newTab = false) => {
    const cmd = results[i];
    if (cmd) cmd.run(newTab);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing || !results.length) return;
    if (e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n')) {
      e.preventDefault();
      setActive((a) => (a + 1) % Math.max(1, results.length));
    } else if (e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p')) {
      e.preventDefault();
      setActive((a) => (a <= 0 ? results.length - 1 : a - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(active, e.metaKey || e.ctrlKey);
    }
  };

  // 按区块分组展示（保持结果顺序）
  let lastSection = '';

  return (
    <motion.div
      className="fixed inset-0 z-50 flex justify-center px-4 pt-[14vh]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
    >
      <div className="absolute inset-0 bg-black/25 backdrop-blur-[3px]" onClick={close} />
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={t('palette.label')}
        className="panel relative flex h-fit max-h-[min(560px,72vh)] w-full max-w-[620px] flex-col overflow-hidden rounded-[20px]"
        initial={{ opacity: 0, scale: 0.97, y: -8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: -4 }}
        transition={{ type: 'spring', stiffness: 520, damping: 36 }}
      >
        <div className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-5">
          <Search size={18} className="shrink-0 text-muted" />
          <input
            data-autofocus
            // 同步聚焦：⌘K 之后立刻打字不能丢字
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t(initial !== undefined ? 'key.focusSearch' : 'palette.placeholder')}
            spellCheck={false}
            autoComplete="off"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={results.length ? `palette-${active}` : undefined}
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-fg outline-none placeholder:text-faint"
          />
          <Kbd>Esc</Kbd>
        </div>
        <div
          ref={listRef}
          id="palette-list"
          role="listbox"
          className="scroll-thin min-h-0 flex-1 overflow-y-auto p-2"
        >
          {!results.length && (
            <p className="p-6 text-center text-sm text-muted">{t('palette.empty')}</p>
          )}
          {results.map((c, i) => {
            const header = c.section !== lastSection ? c.section : null;
            lastSection = c.section;
            return (
              <div key={c.id}>
                {header && (
                  <div className="px-3 pb-1 pt-2.5 text-[11.5px] font-medium text-faint">
                    {t(`palette.section.${header}`)}
                  </div>
                )}
                <button
                  id={`palette-${i}`}
                  data-idx={i}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => i !== active && setActive(i)}
                  onClick={(e) => run(i, e.metaKey || e.ctrlKey)}
                  className={cn(
                    'flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-fg',
                    i === active && 'bg-accent-soft',
                  )}
                >
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-soft text-muted">
                    {c.icon}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[14px]">{c.title}</span>
                  {c.subtitle && (
                    <span className="max-w-[45%] shrink-0 truncate text-[12px] text-faint">
                      {c.subtitle}
                    </span>
                  )}
                  {i === active &&
                    (c.section === 'sites' || c.section === 'search' ? (
                      <CornerDownLeft size={14} className="shrink-0 text-faint" />
                    ) : (
                      <ArrowRight size={14} className="shrink-0 text-faint" />
                    ))}
                </button>
              </div>
            );
          })}
        </div>
        <div className="flex h-9 shrink-0 items-center gap-4 border-t border-line px-5 text-[11.5px] text-faint">
          <span className="flex items-center gap-1">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> {t('search.choose')}
          </span>
          <span className="flex items-center gap-1">
            <Kbd>↵</Kbd> {t('palette.open')}
          </span>
          <span className="flex items-center gap-1">
            <Kbd>⌘ ↵</Kbd> {t('palette.newTab')}
          </span>
          <span className="ml-auto truncate max-sm:hidden">{t('palette.hint')}</span>
        </div>
      </motion.div>
    </motion.div>
  );
}
