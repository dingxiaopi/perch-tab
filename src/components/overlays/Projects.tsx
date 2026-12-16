import { useRef, useState } from 'react';
import {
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
  captureWindow,
  pastedLinks,
  projectLinks,
  restoreLinks,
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
  const next = useRef<HTMLTextAreaElement>(null);
  const todos = useData((s) => s.todos);
  const todo = todos.find((t) => t.id === p.todoId);
  const toast = useUI.getState().toast;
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
        <div className="mb-3 flex items-center gap-2">
          {todo && (
            <button
              aria-label={t(todo.done ? 'todo.markUndone' : 'todo.markDone')}
              onClick={() => useData.getState().toggleTodo(todo.id)}
              className="grid size-5 shrink-0 place-items-center rounded-full border border-white/60"
            >
              {todo.done && <Check size={13} />}
            </button>
          )}
          <select
            className="min-w-0 flex-1 truncate rounded-lg bg-white/10 px-2 py-2 text-[13px] text-white"
            aria-label={t('project.linkTodo')}
            value={todo?.id ?? ''}
            onChange={(e) => change({ todoId: e.target.value || undefined })}
          >
            <option className="bg-[#244a89]" value="">
              {t('project.linkTodo')}
            </option>
            {todos
              .filter((x) => !x.done || x.id === p.todoId)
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
            next.current?.focus();
            next.current?.select();
          }}
        />
      </div>
      <div className="mb-2 mt-5 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <PanelsTopLeft size={16} />
          {t('project.count', { n: p.links.length })}
        </h3>
        {p.links.length > 0 && (
          <Button size="sm" variant="primary" disabled={busy} onClick={restore}>
            {t('project.restore')}
            <ExternalLink size={13} />
          </Button>
        )}
      </div>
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
