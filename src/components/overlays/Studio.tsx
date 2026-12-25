import { isFree } from '@/lib/freeGrid';
import { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { Button, IconButton, Switch } from '@/components/ui/controls';
import { SiteIcon } from '@/components/shell/SiteIcon';
import { SITE_LIBRARY, siteName } from '@/data/sites';
import { GRADIENTS, gradientById } from '@/data/wallpapers';
import { widgetDef } from '@/widgets/registry';
import { t, type MessageKey } from '@/i18n';
import { cn, uid } from '@/lib/utils';
import { validScene, type SceneRule } from '@/lib/scenes';
import { activeGroup, useDesktop } from '@/store/desktop';
import { useSettings } from '@/store/settings';
import { useUI } from '@/store/ui';
import type { WidgetKind, DesktopItem, Group } from '@/store/types';

interface Template {
  title: MessageKey;
  gradient: string;
  icon: string;
  widgets: WidgetKind[];
  sites: string[];
}
const templates: Template[] = [
  {
    title: 'studio.study',
    gradient: 'forest',
    icon: 'GraduationCap',
    widgets: ['pomodoro', 'todo'],
    sites: ['Notion', 'DeepL', 'YouTube', 'Google Drive'],
  },
  {
    title: 'studio.code',
    gradient: 'aurora',
    icon: 'Terminal',
    widgets: ['calendar', 'todo'],
    sites: ['GitHub', 'MDN', 'Stack Overflow', 'Vercel'],
  },
  {
    title: 'studio.design',
    gradient: 'dusk',
    icon: 'Palette',
    widgets: ['notes', 'progress'],
    sites: ['Figma', 'Dribbble', 'Behance', 'Unsplash'],
  },
];

function TemplateCard({ template }: { template: Template }) {
  const title = t(template.title);
  const sites = template.sites.map((name) => SITE_LIBRARY.find((s) => s.name === name)!);
  const widgets = template.widgets.map((kind) => widgetDef(kind));
  const add = () => {
    const desk = useDesktop.getState();
    const items: DesktopItem[] = [
      ...widgets.map((w) => ({
        id: uid('w'),
        type: 'widget' as const,
        kind: w.kind,
        size: w.defaultSize,
      })),
      ...sites.map((s) => ({
        id: uid('s'),
        type: 'site' as const,
        name: siteName(s),
        url: s.url,
        icon: { mode: 'auto' as const },
      })),
    ];
    let name = title;
    for (let i = 2; desk.groups.some((g) => g.name === name); i++) name = title + ' ' + i;
    const id = desk.addGroupWithItems(name, template.icon, items, template.gradient);
    const ui = useUI.getState();
    ui.closeModal();
    ui.toast(t('common.added', { name }), {
      label: t('common.undo'),
      run: () => {
        const state = useDesktop.getState();
        if (state.undoStack.at(-1) === desk.groups && state.groups.some((g) => g.id === id)) {
          state.undo();
          state.setActiveGroup(desk.activeGroupId);
        }
      },
    });
  };
  return (
    <button
      onClick={add}
      aria-label={t('studio.create', { name: title })}
      title={template.sites.join(' · ')}
      className="group overflow-hidden rounded-[14px] bg-card text-left shadow-sm ring-1 ring-line transition hover:-translate-y-0.5 hover:shadow-md hover:ring-accent"
    >
      <div
        className="flex h-20 items-center justify-center gap-2"
        style={{ background: gradientById(template.gradient).css }}
      >
        {widgets.map((w) => (
          <span
            key={w.kind}
            className="grid size-10 place-items-center rounded-[11px] bg-white/20 text-white shadow-sm ring-1 ring-white/30"
          >
            <w.icon size={22} strokeWidth={1.7} />
          </span>
        ))}
        <div className="grid grid-cols-2 gap-1">
          {sites.map((s) => (
            <div key={s.name} className="size-[18px]">
              <SiteIcon url={s.url} name={siteName(s)} icon={{ mode: 'auto' }} />
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between gap-1 px-3 py-2.5">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{title}</div>
          <div className="mt-0.5 truncate text-xs text-muted">
            {widgets.map((w) => w.name).join(' · ')}
          </div>
        </div>
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-accent group-hover:bg-accent group-hover:text-white">
          <Plus size={15} />
        </span>
      </div>
    </button>
  );
}

const field = 'h-8 min-w-0 rounded-lg bg-field px-2 text-[13px] text-fg';
const panel =
  'mb-5 divide-y divide-line rounded-[14px] bg-card shadow-[inset_0_0_0_0.5px_var(--panel-line)]';
const row = 'flex max-sm:flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13.5px]';
const hint = 'mt-0.5 text-xs leading-5 text-muted';

export function Studio() {
  const group = useDesktop(activeGroup);
  const groups = useDesktop((s) => s.groups);
  const adaptive = useSettings((s) => s.adaptiveColor);
  function patch(changes: Partial<Pick<Group, 'gradient' | 'positions' | 'compact' | 'free'>>) {
    useDesktop.getState().updateGroup(group.id, changes);
  }
  return (
    <>
      <h3 className="text-xl font-semibold">{t('studio.templates')}</h3>
      <p className="mt-1 text-[13px] text-muted">{t('studio.hint')}</p>
      <div className="mb-5 mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(155px,100%),1fr))] gap-3">
        {templates.map((template) => (
          <TemplateCard key={template.title} template={template} />
        ))}
      </div>
      <div className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold">
        {t('studio.current')}
        <select
          data-autofocus
          aria-label={t('studio.current')}
          className={cn(field, 'max-w-48 font-normal')}
          value={group.id}
          onChange={(e) => useDesktop.getState().setActiveGroup(e.target.value)}
        >
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>
      <div className={panel}>
        <div className={row}>
          <div className="flex-1">
            {t('studio.free')}
            <p className={hint}>{t('studio.freeHint')}</p>
          </div>
          {isFree(group) && (group.positions || group.compact) && (
            <Button
              size="sm"
              onClick={() => {
                useDesktop.getState().checkpoint();
                patch({ free: true, positions: undefined, compact: undefined });
              }}
            >
              {t('studio.reset')}
            </Button>
          )}
          <Switch
            label={t('studio.free')}
            checked={isFree(group)}
            onChange={(v) => patch({ free: v })}
          />
        </div>
        <div className={cn(row, 'flex-wrap')}>
          <span>{t('studio.wall')}</span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              aria-pressed={!group.gradient}
              className={cn(
                'rounded-lg px-2 py-1 text-xs',
                group.gradient ? 'bg-soft text-muted' : 'bg-accent-soft text-accent',
              )}
              onClick={() => patch({ gradient: undefined })}
            >
              {t('studio.global')}
            </button>
            {GRADIENTS.map((g) => (
              <button
                key={g.id}
                style={{ background: g.css }}
                title={g.name}
                aria-label={g.name}
                aria-pressed={g.id === group.gradient}
                className={cn(
                  'grid size-6 place-items-center rounded-full transition hover:scale-110',
                  g.id === group.gradient &&
                    'ring-2 ring-accent ring-offset-2 ring-offset-panel-solid',
                )}
                onClick={() => patch({ gradient: g.id })}
              >
                {g.id === group.gradient && (
                  <Check size={15} className="text-white drop-shadow-md" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className={panel}>
        <div className={row}>
          <div>
            {t('studio.adaptive')}
            <p className={hint}>{t('studio.adaptiveHint')}</p>
          </div>
          <Switch
            label={t('studio.adaptive')}
            checked={adaptive}
            onChange={(v) => useSettings.getState().set('adaptiveColor', v)}
          />
        </div>
      </div>
      <Schedule />
    </>
  );
}

const periods = ['all', 'weekdays', 'weekend'] as const;
function Schedule() {
  const groups = useDesktop((s) => s.groups);
  const rules = useSettings((s) => s.sceneRules);
  const [rule, setRule] = useState<SceneRule>(() => ({
    days: 'weekdays',
    time: '09:00',
    groupId: activeGroup(useDesktop.getState()).id,
  }));
  const match = rules.findIndex((r) => r.days === rule.days && r.time === rule.time);
  const save = (list: SceneRule[]) => useSettings.getState().set('sceneRules', list);
  return (
    <>
      <h4 className="px-1 text-sm font-semibold">{t('studio.schedule')}</h4>
      <p className={cn(hint, 'mb-2 px-1')}>{t('studio.scheduleHint')}</p>
      <div className={panel}>
        {rules.map((r, i) => (
          <div className={row} key={i}>
            <button
              className="flex min-w-0 flex-1 items-center gap-4 hover:text-accent"
              onClick={() => setRule(r)}
            >
              <span>{t(('studio.' + r.days) as MessageKey)}</span>
              <span className="font-semibold tabular-nums">{r.time}</span>
              <span className="truncate">
                {groups.find((g) => g.id === r.groupId)?.name ?? t('studio.gone')}
              </span>
            </button>
            <IconButton
              label={t('common.delete')}
              onClick={() => save(rules.filter((_, j) => i !== j))}
            >
              <Trash2 size={15} />
            </IconButton>
          </div>
        ))}
        <form
          className={cn(row, 'flex-wrap')}
          onSubmit={(e) => {
            e.preventDefault();
            if (!validScene(rule) || !groups.some((g) => g.id === rule.groupId)) return;
            save(
              [...rules.filter((_, i) => i !== match), rule].sort((a, b) =>
                a.time.localeCompare(b.time),
              ),
            );
          }}
        >
          <select
            aria-label={t('studio.days')}
            className={field}
            value={rule.days}
            onChange={(e) => setRule({ ...rule, days: e.target.value as SceneRule['days'] })}
          >
            {periods.map((p) => (
              <option key={p} value={p}>
                {t(('studio.' + p) as MessageKey)}
              </option>
            ))}
          </select>
          <input
            type="time"
            required
            aria-label={t('studio.time')}
            className={field}
            value={rule.time}
            onChange={(e) => setRule({ ...rule, time: e.target.value })}
          />
          <select
            aria-label={t('studio.target')}
            className={cn(field, 'min-w-24 flex-1')}
            value={rule.groupId}
            onChange={(e) => setRule({ ...rule, groupId: e.target.value })}
          >
            {!groups.some((g) => g.id === rule.groupId) && (
              <option disabled value={rule.groupId}>
                {t('studio.gone')}
              </option>
            )}
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            variant="primary"
            disabled={
              !validScene(rule) ||
              !groups.some((g) => g.id === rule.groupId) ||
              rules[match]?.groupId === rule.groupId
            }
          >
            {t(match < 0 ? 'common.add' : 'studio.replace')}
          </Button>
        </form>
      </div>
    </>
  );
}
