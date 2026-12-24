import { useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  ChevronRight,
  ExternalLink,
  Globe,
  Layers,
  Pause,
  Play,
  Plus,
  Trash2,
  X,
  PanelsTopLeft,
  Timer,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button, IconButton } from '@/components/ui/controls';
import { t, locale } from '@/i18n';
import {
  archiveNext,
  captureWindow,
  openTabs,
  pastedLinks,
  projectLinks,
  projectTodos,
  restoreLinks,
  switchTabs,
  type OpenTab,
  type Project,
  type ProjectLink,
} from '@/lib/projects';
import { startFocus, timeLeft } from '@/lib/focus';
import { Remaining } from '@/components/shell/ResumeProject';
import { cn, isExtension, uid } from '@/lib/utils';
import { useProjects } from '@/store/projects';
import { useUI } from '@/store/ui';
import { useData } from '@/store/data';
import { openWidget } from '@/widgets/registry';
import { StepCount } from '@/components/ui/StepCount';
import { dueLabel, RepeatIcon } from '@/components/ui/TodoDue';
import { ymd } from '@/lib/date';
import { formatMinutes, projectMinutes } from '@/lib/focusStats';
import { flushStorage } from '@/store/storage';
import { addQuickTodo } from '@/store/widgetActions';

/** 上次切换到的项目：再次切换时，默认把当前标签页收回那里 */
const WORKSPACE = 'lifetab:workspace';

const blank = (): Project => ({
  id: uid('p'),
  name: '',
  next: '',
  links: [],
  updatedAt: Date.now(),
});
const label = (p: Project) => p.name.trim() || t('project.untitled');
export default function Projects({ projectId }: { projectId?: string }) {
  const items = useProjects((s) => s.items);
  const [draft, setDraft] = useState(blank);
  const activeId = useData((s) => s.pomodoro.projectId);
  const [selected, select] = useState(projectId ?? activeId ?? items[0]?.id ?? draft.id);
  const project =
    items.find((p) => p.id === selected) ?? (selected === draft.id ? draft : (items[0] ?? draft));
  const create = () => {
    const p = blank();
    setDraft(p);
    select(p.id);
  };
  const remove = () => {
    const data = useData.getState();
    if (data.pomodoro.projectId === project.id) data.setPomodoro({ projectId: undefined });
    useProjects.getState().remove(project.id);
    const first = useProjects.getState().items[0];
    if (first) select(first.id);
    else create();
    useUI.getState().toast(t('common.deleted', { name: label(project) }), {
      label: t('common.undo'),
      run: () => {
        useProjects.getState().put(project);
        select(project.id);
      },
    });
  };
  return (
    <Modal
      title={t('project.title')}
      subtitle={t('project.local')}
      width={790}
      onClose={useUI.getState().closeModal}
    >
      <div className="flex min-h-0 flex-col border-t border-line sm:flex-row">
        <div className="flex shrink-0 flex-col gap-2 bg-soft p-3 sm:w-52">
          <Button onClick={create}>
            <Plus size={16} />
            {t('project.new')}
          </Button>
          <div className="scroll-thin flex gap-1 overflow-auto sm:min-h-0 sm:flex-col">
            {items.map((p) => (
              <button
                key={p.id}
                aria-pressed={p.id === project.id}
                onClick={() => select(p.id)}
                className={cn(
                  'flex w-40 shrink-0 items-center gap-2 rounded-xl p-3 text-left sm:w-full',
                  p.id === project.id ? 'bg-accent-soft text-accent' : 'hover:bg-hover',
                )}
              >
                <Layers size={16} className="shrink-0" />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium">{label(p)}</span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted">
                    {t('project.count', { n: p.links.length })} ·{' '}
                    {new Date(p.updatedAt).toLocaleDateString(locale(), {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
        <ProjectEditor
          key={project.id}
          project={project}
          saved={items.includes(project)}
          remove={remove}
        />
      </div>
    </Modal>
  );
}

function ProjectEditor({
  project: p,
  saved,
  remove,
}: {
  project: Project;
  saved: boolean;
  remove: () => void;
}) {
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<ProjectLink[]>([]);
  const [excluded, setExcluded] = useState(new Set<string>());
  const [busy, setBusy] = useState(false);
  const [switching, setSwitching] = useState<OpenTab[]>();
  const next = useRef<HTMLTextAreaElement>(null);
  const todos = useData((s) => s.todos);
  const linked = projectTodos(p, todos);
  const focused = useData((s) => projectMinutes(s.focusLog, p.id));
  const [task, setTask] = useState('');
  const toast = useUI.getState().toast;
  const link = (id: string) => id && change({ todoIds: [...new Set([...(p.todoIds ?? []), id])] });
  const change = (patch: Partial<Project>) => {
    const store = useProjects.getState();
    const current = store.items.find((item) => item.id === p.id) ?? p;
    store.put({ ...current, ...patch, updatedAt: Date.now() });
  };
  const add = (links: ProjectLink[]) => {
    const all = projectLinks([...p.links, ...links]);
    const n = all.length - p.links.length;
    if (!n) {
      toast(t('project.noLinks'));
      return;
    }
    change({ links: all });
    toast(t('project.added', { n }));
    if (!preview.length) setText('');
    setPreview([]);
  };
  const capture = async () => {
    setBusy(true);
    try {
      const links = await captureWindow();
      if (!links) return toast(t('project.denied'));
      const fresh = links.filter((l) => !p.links.some((item) => item.url === l.url));
      if (!fresh.length) return toast(t('project.noLinks'));
      setPreview(fresh);
      setExcluded(new Set());
    } catch {
      toast(t('project.denied'));
    } finally {
      setBusy(false);
    }
  };
  const startSwitch = async () => {
    try {
      const tabs = await openTabs();
      if (tabs) setSwitching(tabs);
      else toast(t('project.denied'));
    } catch {
      toast(t('project.denied'));
    }
  };
  const restore = async () => {
    if (p.links.length > 10 && !window.confirm(t('project.confirm', { n: p.links.length }))) return;
    setBusy(true);
    try {
      const result = await restoreLinks(p.links);
      toast(t(result.failed ? 'project.blocked' : 'project.opened', result));
    } catch {
      toast(t('project.error'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="scroll-thin min-h-0 min-w-0 flex-1 overflow-y-auto p-4 sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <input
          data-autofocus
          className="min-w-0 flex-1 rounded-lg bg-transparent px-1 text-xl font-semibold text-fg outline-none focus:ring-2 focus:ring-accent/40"
          aria-label={t('project.name')}
          placeholder={t('project.name')}
          maxLength={80}
          value={p.name}
          onChange={(e) => change({ name: e.target.value })}
        />
        {saved && (
          <IconButton label={t('project.remove')} onClick={remove}>
            <Trash2 size={16} />
          </IconButton>
        )}
      </div>
      <div className="rounded-[18px] bg-gradient-to-br from-[#253f8d] via-[#244a89] to-[#176475] p-4 text-white">
        <label className="block text-[12px] font-medium text-white/80">
          {t('project.next')}
          <textarea
            ref={next}
            rows={2}
            maxLength={800}
            value={p.next}
            onChange={(e) => change({ next: e.target.value })}
            placeholder={t('project.prompt')}
            className="mt-1 block w-full resize-none bg-transparent text-base leading-6 text-white outline-none placeholder:text-white/60"
          />
        </label>
        {linked.length > 0 && (
          <ul className="mb-2 space-y-1" aria-label={t('project.todos')}>
            {linked.map((x) => (
              <li key={x.id} className="group flex items-center gap-2 text-[13.5px]">
                <button
                  aria-label={t(x.done ? 'todo.markUndone' : 'todo.markDone')}
                  onClick={() => useData.getState().toggleTodo(x.id)}
                  className="grid size-[18px] shrink-0 place-items-center rounded-full border border-white/60"
                >
                  {x.done && <Check size={12} />}
                </button>
                <span
                  className={cn('min-w-0 flex-1 truncate', x.done && 'text-white/55 line-through')}
                  title={x.text}
                >
                  {x.text}
                </span>
                <StepCount todo={x} className="text-xs text-white/70" />
                <span className="shrink-0 text-xs text-white/70">
                  <RepeatIcon todo={x} /> {dueLabel(x, ymd(new Date()))}
                </span>
                <button
                  aria-label={t('project.unlink', { name: x.text })}
                  title={t('project.unlinkTodo')}
                  onClick={() =>
                    change({
                      todoIds: linked.filter((y) => y.id !== x.id).map((y) => y.id),
                    })
                  }
                  className="grid size-6 shrink-0 place-items-center rounded-md text-white/60 hover:bg-white/15 hover:text-white"
                >
                  <X size={13} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mb-3 flex items-center gap-2">
          <input
            value={task}
            onChange={(e) => setTask(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
              const id = addQuickTodo(task);
              if (id) link(id);
              setTask('');
            }}
            aria-label={t('project.addTodo')}
            placeholder={t('project.addTodo')}
            className="min-w-0 flex-[2] rounded-lg bg-white/10 px-2 py-2 text-[13px] outline-none placeholder:text-white/60 focus:bg-white/15"
          />
          <select
            className="min-w-0 flex-1 truncate rounded-lg bg-white/10 px-2 py-2 text-[13px] text-white"
            aria-label={t('project.linkTodo')}
            value=""
            onChange={(e) => link(e.target.value)}
          >
            <option className="bg-[#244a89]" value="">
              {t('project.linkTodo')}
            </option>
            {todos
              .filter((x) => !x.done && !linked.includes(x))
              .map((x) => (
                <option className="bg-[#244a89]" key={x.id} value={x.id}>
                  {x.text}
                </option>
              ))}
          </select>
        </div>
        <FocusRow
          id={p.id}
          onStart={() => change({})}
          onFinish={() => {
            change({ log: archiveNext(p) });
            next.current?.focus();
            next.current?.select();
          }}
        />
      </div>
      <textarea
        rows={2}
        maxLength={4000}
        value={p.note ?? ''}
        onChange={(e) => change({ note: e.target.value })}
        placeholder={t('project.note')}
        aria-label={t('project.note')}
        className="mt-3 block max-h-60 w-full resize-none rounded-xl bg-field px-3 py-2.5 text-[13px] leading-5 outline-none [field-sizing:content] placeholder:text-faint focus:ring-2 focus:ring-accent/40"
      />
      {(focused > 0 || !!p.log?.length) && (
        <details className="mt-2 text-[12.5px]">
          <summary className="select-none rounded-lg px-1 py-1 text-muted hover:text-fg">
            {t('project.log')}
            {focused > 0 && ' · ' + t('project.focused', { time: formatMinutes(focused) })}
          </summary>
          <ul className="scroll-thin mt-1 max-h-40 space-y-2 overflow-y-auto border-l-2 border-line pl-3">
            {p.log?.map((x) => (
              <li key={x.at}>
                <time className="text-[11px] text-faint">
                  {new Date(x.at).toLocaleString(locale(), {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </time>
                <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{x.text}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="mb-2 mt-5 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <PanelsTopLeft size={16} />
          {t('project.count', { n: p.links.length })}
        </h3>
        {p.links.length > 0 && (
          <div className="flex gap-2">
            {isExtension && !switching && (
              <Button size="sm" disabled={busy} onClick={startSwitch}>
                <ArrowLeftRight size={13} />
                {t('project.switch')}
              </Button>
            )}
            <Button size="sm" variant="primary" disabled={busy} onClick={restore}>
              {t('project.restore')}
              <ExternalLink size={13} />
            </Button>
          </div>
        )}
      </div>
      {switching && (
        <SwitchPanel project={p} tabs={switching} onClose={() => setSwitching(undefined)} />
      )}
      {preview.length > 0 ? (
        <div className="rounded-xl bg-soft p-3 text-[13px]">
          <div className="mb-2 text-muted">{t('project.preview')}</div>
          <div className="scroll-thin max-h-48 overflow-y-auto">
            {preview.map((link) => (
              <label key={link.url} className="flex items-center gap-2 py-1.5">
                <input
                  type="checkbox"
                  checked={!excluded.has(link.url)}
                  onChange={() => {
                    const set = new Set(excluded);
                    if (set.has(link.url)) set.delete(link.url);
                    else set.add(link.url);
                    setExcluded(set);
                  }}
                />
                <span className="min-w-0">
                  <span className="block truncate">{link.title}</span>
                  <span className="block truncate text-xs text-muted" title={link.url}>
                    {link.url}
                  </span>
                </span>
              </label>
            ))}
          </div>
          <div className="mt-2 flex justify-end gap-2">
            <Button size="sm" onClick={() => setPreview([])}>
              {t('common.cancel')}
            </Button>
            <Button
              size="sm"
              variant="primary"
              disabled={preview.length === excluded.size}
              onClick={() => add(preview.filter((l) => !excluded.has(l.url)))}
            >
              {t('project.collect', { n: preview.length - excluded.size })}
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2 rounded-xl bg-field p-2">
            <textarea
              rows={2}
              className="min-w-0 flex-1 resize-none bg-transparent px-1 py-1 text-[13px] outline-none placeholder:text-faint"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('project.paste')}
              aria-label={t('project.paste')}
            />
            <Button
              size="sm"
              variant="primary"
              disabled={!text.trim()}
              onClick={() => add(pastedLinks(text))}
            >
              {t('common.add')}
            </Button>
          </div>
          {isExtension ? (
            <Button size="sm" variant="ghost" className="mt-1" disabled={busy} onClick={capture}>
              <Plus size={14} />
              {t('project.capture')}
            </Button>
          ) : (
            <p className="mt-2 text-xs text-muted">{t('project.web')}</p>
          )}
        </>
      )}
      <ul className="mt-2 divide-y divide-line">
        {p.links.map((link) => (
          <li key={link.url} className="flex items-center gap-2 py-1">
            <a
              className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-2 hover:bg-hover"
              href={link.url}
              target="_blank"
              rel="noreferrer"
              title={link.url}
            >
              <Globe size={16} className="shrink-0 text-muted" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium">{link.title}</span>
                <span className="block truncate text-xs text-muted">{link.url}</span>
              </span>
              <ChevronRight size={14} />
            </a>
            <IconButton
              label={t('project.unlink', { name: link.title })}
              onClick={() => change({ links: p.links.filter((l) => l.url !== link.url) })}
            >
              <X size={14} />
            </IconButton>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 确认切换：说明哪些标签页会收起、存到哪里，再动用户的窗口 */
function SwitchPanel({
  project,
  tabs,
  onClose,
}: {
  project: Project;
  tabs: OpenTab[];
  onClose: () => void;
}) {
  const others = useProjects((s) => s.items).filter((x) => x.id !== project.id);
  const [target, setTarget] = useState(() => {
    const last = localStorage.getItem(WORKSPACE);
    return others.some((x) => x.id === last) ? last! : 'new';
  });
  const [busy, setBusy] = useState(false);
  const keep = new Set(project.links.map((x) => x.url));
  const closing = tabs.filter((x) => !keep.has(x.url));

  const run = async () => {
    const { toast } = useUI.getState();
    setBusy(true);
    try {
      if (closing.length) {
        const { items, put } = useProjects.getState();
        const links = closing.map(({ url, title }) => ({ url, title }));
        const dest = items.find((x) => x.id === target) ?? {
          ...blank(),
          name: t('project.window', {
            date: new Date().toLocaleDateString(locale(), { month: 'short', day: 'numeric' }),
          }),
        };
        put({ ...dest, links: projectLinks([...dest.links, ...links]), updatedAt: Date.now() });
      }
      useProjects.getState().put({ ...project, updatedAt: Date.now() });
      // 标签页关掉就找不回来了，必须先确认已经写进本机存储
      if (!flushStorage()) return toast(t('storage.failed'));
      const result = await switchTabs(project.links, closing);
      localStorage.setItem(WORKSPACE, project.id);
      toast(
        result.failed
          ? t('project.blocked', result)
          : t('project.switched', { name: label(project), n: result.closed }),
      );
      onClose();
    } catch {
      toast(t('project.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-3 rounded-xl bg-accent-soft p-3 text-[13px]">
      <p>
        {closing.length ? t('project.switchHint', { n: closing.length }) : t('project.switchEmpty')}
      </p>
      {closing.length > 0 && (
        <label className="mt-2 flex items-center gap-2">
          <span className="shrink-0 text-muted">{t('project.switchTo')}</span>
          <select
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="h-8 min-w-0 flex-1 rounded-lg bg-card px-2"
          >
            <option value="new">{t('popup.newProject')}</option>
            {others.map((x) => (
              <option key={x.id} value={x.id}>
                {label(x)}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <Button size="sm" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button size="sm" variant="primary" disabled={busy} onClick={run}>
          {closing.length ? t('project.switchRun', { n: closing.length }) : t('project.switch')}
        </Button>
      </div>
    </div>
  );
}

function FocusRow({
  id,
  onStart,
  onFinish,
}: {
  id: string;
  onStart: () => void;
  onFinish: () => void;
}) {
  const timer = useData((s) => s.pomodoro);
  const running = timer.endAt !== null;
  const own = timer.projectId === id;
  const pause = () =>
    useData
      .getState()
      .setPomodoro({ endAt: null, remaining: Math.max(0, (timer.endAt ?? 0) - Date.now()) });
  const start = () => {
    if (own) useData.getState().setPomodoro({ endAt: Date.now() + timer.remaining });
    else if (!startFocus(timer.durations.focus, id)) return;
    onStart();
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/20 pt-3">
      <button
        className="flex items-center gap-1.5 text-sm tabular-nums"
        onClick={() => openWidget('pomodoro', 'timer')}
      >
        <Timer size={15} />
        {running ? (
          <Remaining end={timer.endAt!} />
        ) : (
          timeLeft(own ? timer.remaining : timer.durations.focus * 60000)
        )}
      </button>
      {running && !own ? (
        <button className="text-sm underline" onClick={() => openWidget('pomodoro', 'timer')}>
          {t('project.running')}
        </button>
      ) : (
        <div className="flex items-center gap-3 text-[13px]">
          {own && (
            <button
              onClick={() => {
                useData.getState().setPomodoro({
                  endAt: null,
                  remaining: timer.durations.focus * 60000,
                  projectId: undefined,
                  sessionMs: undefined,
                });
                onFinish();
              }}
            >
              {t('project.finish')}
            </button>
          )}
          <button
            className="flex items-center gap-1.5 rounded-full bg-[#ffda82] px-3 py-2 font-medium text-[#17263d]"
            onClick={running ? pause : start}
          >
            {running ? <Pause size={13} /> : <Play size={13} />}
            {t(running ? 'pomo.pause' : own ? 'project.resume' : 'project.start')}
          </button>
        </div>
      )}
    </div>
  );
}
