import { ChevronDown, PanelsTopLeft } from 'lucide-react';
import { SiteIcon } from '@/components/shell/SiteIcon';
import { cn } from '@/lib/utils';
import { useSettings } from '@/store/settings';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { completeTodo, useProjectCard } from './data';
import { t } from './messages';

const GLASS = 'linear-gradient(145deg, #253f8df0, #244a89f0 45%, #176475f2)';

export default function ProjectCard({ id, cols, rows, preview }: WidgetProps) {
  const { project, todos, items, pinned, pin } = useProjectCard(id, preview);
  const newTab = useSettings((s) => s.openInNewTab);

  if (!project)
    return (
      <WidgetShell
        glass={GLASS}
        className="flex flex-col items-center justify-center gap-2 p-3 text-center text-[12px] text-[var(--w-muted)]"
      >
        <PanelsTopLeft size={24} strokeWidth={1.6} aria-hidden />
        {t('empty')}
      </WidgetShell>
    );

  const name = (p: { name: string }) => p.name.trim() || t('untitled');
  const done = todos.filter((x) => x.done).length;
  const open = todos.filter((x) => !x.done);
  const wide = cols >= 4;
  const small = !wide && rows < 4;
  const links = project.links.slice(0, wide ? 8 : small ? 4 : 5);

  return (
    <WidgetShell glass={GLASS} className="flex flex-col px-3.5 py-3">
      <div className="relative flex shrink-0 items-center gap-1">
        <span className="truncate text-[14.5px] font-semibold">{name(project)}</span>
        {items.length > 1 && !preview && (
          <>
            <ChevronDown size={13} className="shrink-0 text-[var(--w-muted)]" aria-hidden />
            {/* 原生选择框盖在名称上，键盘和触屏都能用 */}
            <select
              data-no-drag
              aria-label={t('pick')}
              title={t('pick')}
              value={pinned ?? ''}
              onChange={(e) => pin(e.target.value || undefined)}
              className="absolute inset-0 cursor-pointer opacity-0"
            >
              <option value="">{t('auto')}</option>
              {items.map((p) => (
                <option key={p.id} value={p.id}>
                  {name(p)}
                </option>
              ))}
            </select>
          </>
        )}
      </div>
      <p
        title={project.next}
        className={cn(
          'mt-1 shrink-0 text-[12.5px] leading-[17px]',
          rows >= 4 ? 'line-clamp-4' : small ? 'line-clamp-2' : 'line-clamp-1',
          !project.next && 'text-[var(--w-muted)]',
        )}
      >
        {project.next || t('noNext')}
      </p>
      {!small && open.length > 0 ? (
        <ul
          data-scroll
          className="scroll-none mt-1.5 min-h-0 flex-1 overflow-y-auto overscroll-contain"
        >
          {open.map((x) => (
            <li
              key={x.id}
              title={x.text}
              className="flex min-w-0 items-center gap-2 text-[12.5px] leading-[22px]"
            >
              <button
                data-no-drag
                aria-label={t('check', { name: x.text })}
                onClick={() => !preview && completeTodo(x.id)}
                className="size-[13px] shrink-0 rounded-full border-[1.5px] border-[var(--w-muted)] hover:bg-[var(--w-field)]"
              />
              <span className="truncate">{x.text}</span>
            </li>
          ))}
        </ul>
      ) : (
        <span className="flex-1" />
      )}
      {todos.length > 0 && (
        <div className="mt-1.5 flex shrink-0 items-center gap-2 text-[11px] text-[var(--w-muted)]">
          <span className="h-[4px] flex-1 overflow-hidden rounded-full bg-[var(--w-field)]">
            <span
              className="block h-full rounded-full bg-[#7fe0c0]"
              style={{ width: `${(done / todos.length) * 100}%` }}
            />
          </span>
          <span className="tabular-nums" title={t('progress', { done, total: todos.length })}>
            {done}/{todos.length}
          </span>
        </div>
      )}
      {links.length > 0 && (
        <div role="group" aria-label={t('links')} className="mt-2 flex shrink-0 gap-1.5">
          {links.map((x) => (
            <a
              key={x.url}
              href={preview ? undefined : x.url}
              target={newTab ? '_blank' : undefined}
              rel="noopener noreferrer"
              draggable={false}
              title={x.title}
              aria-label={x.title}
              className="size-[22px] transition-transform hover:scale-110"
              style={{ ['--radius' as string]: '28%' }}
            >
              <SiteIcon name={x.title} url={x.url} icon={{ mode: preview ? 'text' : 'auto' }} />
            </a>
          ))}
        </div>
      )}
    </WidgetShell>
  );
}
