/**
 * 工具栏弹窗：保存当前网页、记一条待办、看今天的安排和计时。
 * 弹窗是扩展页面，直接读写和新标签页相同的数据，两边实时同步。
 */
import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Globe,
  LayoutGrid,
  PanelsTopLeft,
  Pause,
  Play,
  Plus,
  Timer,
} from 'lucide-react';
import { Remaining } from '@/components/shell/ResumeProject';
import { dueLabel, RepeatIcon, repeatLabel } from '@/components/ui/TodoDue';
import { t } from '@/i18n';
import { ymd } from '@/lib/date';
import { startFocus, useFocusClock, isTimerPaused, toggleTimer, timeLeft } from '@/lib/focus';
import { projectLinks, type ProjectLink } from '@/lib/projects';
import { parseTodoInput } from '@/lib/todoInput';
import { hostOf } from '@/lib/url';
import { cn, uid } from '@/lib/utils';
import { addLinkToDesktop } from '@/store/addLink';
import { useData } from '@/store/data';
import { useProjects } from '@/store/projects';
import { saveForLater } from '@/store/reading';
import { startReminders } from '@/store/reminders';
import { useUI } from '@/store/ui';
import { addQuickTodo, sortedTodos } from '@/store/widgetActions';

const NEW = 'new';

export function Popup() {
  useFocusClock();
  useEffect(() => startReminders(), []);
  return (
    <main className="flex flex-col gap-3 p-3.5 pb-4">
      <PageCard />
      <QuickTodo />
      <Today />
      <Status />
      <footer className="flex items-center justify-between border-t border-line pt-3">
        <FocusButton />
        <button
          onClick={() => {
            void chrome.tabs.create({});
            window.close();
          }}
          className="flex h-8 items-center gap-1 rounded-lg px-2 text-[13px] text-muted hover:bg-hover hover:text-fg"
        >
          {t('popup.open')} <ArrowUpRight size={14} />
        </button>
      </footer>
    </main>
  );
}

/** 弹窗很矮，悬浮的提示条会盖住底部按钮，所以在内容里显示最近一条 */
function Status() {
  const toast = useUI((s) => s.toasts[s.toasts.length - 1]);
  if (!toast) return null;
  return (
    <p
      role="status"
      className="flex items-center gap-2 rounded-[10px] bg-accent-soft px-3 py-2 text-[12.5px]"
    >
      <span className="min-w-0 flex-1 truncate">{toast.message}</span>
      {toast.action && (
        <button
          className="shrink-0 font-medium text-accent"
          onClick={() => {
            toast.action!.run();
            useUI.getState().dismissToast(toast.id);
          }}
        >
          {toast.action.label}
        </button>
      )}
    </p>
  );
}

/** 点击扩展图标会临时授予当前标签页的读取权限，不需要「读取浏览记录」 */
function useCurrentPage() {
  const [page, setPage] = useState<ProjectLink | null>();
  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }).then(
      ([tab]) => setPage(projectLinks([{ url: tab?.url, title: tab?.title }])[0] ?? null),
      () => setPage(null),
    );
  }, []);
  return page;
}

function PageCard() {
  const page = useCurrentPage();
  const saved = useData((s) => !!page && s.reading.some((x) => x.url === page.url));
  const projects = useProjects((s) => s.items);
  if (page === undefined) return <div className="h-[106px]" />;
  if (!page)
    return (
      <p className="rounded-xl bg-soft px-3 py-3 text-[12.5px] text-muted">
        {t('popup.unsupported')}
      </p>
    );

  const saveTo = (id: string) => {
    const { items, put } = useProjects.getState();
    const { toast } = useUI.getState();
    const project = items.find((p) => p.id === id);
    if (id !== NEW && !project) return;
    const target = project ?? {
      id: uid('p'),
      name: page.title.slice(0, 80),
      next: '',
      links: [],
      updatedAt: 0,
    };
    const name = target.name.trim() || t('project.untitled');
    if (target.links.some((l) => l.url === page.url))
      return toast(t('popup.projectExists', { name }));
    put({ ...target, links: [...target.links, page], updatedAt: Date.now() });
    toast(t('popup.projectSaved', { name }));
  };

  const action =
    'flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-field px-2 text-[12.5px] hover:bg-hover';
  return (
    <section>
      <div className="mb-2.5 flex items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-soft text-muted">
          <Globe size={16} />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[13.5px] font-medium">{page.title}</span>
          <span className="block truncate text-[11.5px] text-muted">{hostOf(page.url)}</span>
        </span>
      </div>
      <div className="flex gap-1.5">
        <button className={action} disabled={saved} onClick={() => saveForLater([page], true)}>
          {saved ? <Check size={14} className="text-[#16946d]" /> : <BookOpen size={14} />}
          <span className="truncate">{t(saved ? 'popup.saved' : 'popup.saveReading')}</span>
        </button>
        <button className={action} onClick={() => addLinkToDesktop(page)}>
          <LayoutGrid size={14} className="shrink-0" />
          <span className="truncate">{t('popup.desktop')}</span>
        </button>
        <label className={cn(action, 'relative focus-within:ring-2 focus-within:ring-accent')}>
          <PanelsTopLeft size={14} className="shrink-0" />
          <span className="truncate">{t('popup.project')}</span>
          <select
            aria-label={t('popup.project')}
            value=""
            onChange={(e) => saveTo(e.target.value)}
            className="absolute inset-0 opacity-0"
          >
            <option value="" disabled>
              {t('popup.project')}
            </option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name.trim() || t('project.untitled')}
              </option>
            ))}
            <option value={NEW}>{t('popup.newProject')}</option>
          </select>
        </label>
      </div>
    </section>
  );
}

function QuickTodo() {
  const [text, setText] = useState('');
  const parsed = parseTodoInput(text);
  const when = [repeatLabel(parsed), dueLabel(parsed, ymd(new Date()))].filter(Boolean).join(' · ');
  const add = () => {
    if (!text.trim()) return;
    addQuickTodo(text);
    setText('');
  };
  return (
    <div className="flex h-10 items-center gap-1.5 rounded-[11px] bg-field pl-3 pr-1.5 focus-within:ring-2 focus-within:ring-accent/40">
      <input
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && add()}
        aria-label={t('common.add')}
        placeholder={t('popup.todo')}
        className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-faint"
      />
      {when && <span className="shrink-0 text-[11.5px] text-accent">{when}</span>}
      <button
        onClick={add}
        disabled={!text.trim()}
        aria-label={t('common.add')}
        className="grid size-7 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent disabled:bg-transparent disabled:text-faint"
      >
        <Plus size={15} />
      </button>
    </div>
  );
}

function Today() {
  const today = ymd(new Date());
  const todos = useData((s) => s.todos);
  const list = sortedTodos(todos.filter((x) => !x.done && x.due && x.due <= today));
  return (
    <section>
      <h2 className="mb-1 px-1 text-[12px] font-medium text-muted">{t('popup.today')}</h2>
      {!list.length && <p className="px-1 text-[12.5px] text-faint">{t('popup.todayEmpty')}</p>}
      <ul className="scroll-thin max-h-44 overflow-y-auto">
        {list.map((todo) => (
          <li key={todo.id} className="flex items-center gap-2 rounded-lg px-1 py-1.5">
            <button
              aria-label={t('todo.markDone')}
              onClick={() => useData.getState().toggleTodo(todo.id)}
              className="size-4 shrink-0 rounded-full border-[1.5px] border-faint hover:border-accent"
            />
            <span className="min-w-0 flex-1 truncate text-[13px]">{todo.text}</span>
            <span
              className={cn(
                'shrink-0 text-[11.5px]',
                todo.due! < today ? 'text-red-500' : 'text-muted',
              )}
            >
              <RepeatIcon todo={todo} size={10} />{' '}
              {todo.due! < today ? t('todo.overdue') : todo.time}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FocusButton() {
  const timer = useData((s) => s.pomodoro);
  const running = timer.endAt !== null;
  const paused = isTimerPaused(timer);
  return (
    <button
      onClick={() => (running || paused ? toggleTimer() : startFocus(timer.durations.focus))}
      aria-label={running ? t('pomo.pause') : paused ? t('pomo.resume') : undefined}
      className="flex h-8 items-center gap-1.5 rounded-full bg-[#ff6b5e]/12 px-3 text-[13px] font-medium text-[#d8453a] hover:bg-[#ff6b5e]/20 dark:text-[#ff8a7f]"
    >
      <Timer size={14} />
      {running ? (
        <>
          <Remaining end={timer.endAt!} /> <Pause size={12} fill="currentColor" />
        </>
      ) : (
        <>
          {paused
            ? t('pomo.resume') + ' · ' + timeLeft(timer.remaining)
            : t('popup.focus', { n: timer.durations.focus })}{' '}
          <Play size={11} fill="currentColor" />
        </>
      )}
    </button>
  );
}
