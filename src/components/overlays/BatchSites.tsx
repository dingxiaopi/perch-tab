import { useMemo, useState, useRef } from 'react';
import {
  Check,
  ClipboardList,
  FolderPlus,
  Globe,
  Layers,
  LayoutGrid,
  Link2,
  Minus,
  PanelsTopLeft,
  Plus,
  Search,
  Star,
} from 'lucide-react';
import { SiteIcon } from '@/components/shell/SiteIcon';
import { Button, Switch, TextInput } from '@/components/ui/controls';
import { SITE_LIBRARY, lookupBrand, siteName } from '@/data/sites';
import { allSites } from '@/lib/layout';
import {
  batchKey,
  candidate,
  makeSites,
  parseSites,
  uniqueSites,
  type Candidate,
} from '@/lib/siteBatch';
import { hostOf } from '@/lib/url';
import { cn, uid } from '@/lib/utils';
import { useProjects } from '@/store/projects';
import { useSettings } from '@/store/settings';
import type { Group } from '@/store/types';
import { t } from '@/i18n';
import { addToGroup, EmptyResults } from './addControls';

const sources = [
  { id: 'paste', label: 'batch.paste', icon: ClipboardList },
  { id: 'library', label: 'batch.library', icon: Globe },
  { id: 'project', label: 'batch.project', icon: PanelsTopLeft },
] as const;
export type Source = (typeof sources)[number]['id'];
const colors = ['#20283a', '#ffd065', '#5865de', '#137864'];

// Unknown hosts use a local monogram until the user confirms the import.
function Thumbnail({ site, color }: { site: Candidate; color?: string }) {
  const local = lookupBrand(hostOf(site.url));
  return (
    <div className="size-9 shrink-0">
      <SiteIcon
        name={site.title}
        url={site.url}
        icon={color || !local ? { mode: 'text', bg: color } : { mode: 'auto' }}
      />
    </div>
  );
}

export function BatchSites({
  group,
  onDone,
  source,
  setSource,
  text,
  setText,
}: {
  group: Group;
  onDone: () => void;
  source: Source;
  setSource: (v: Source) => void;
  text: string;
  setText: (v: string) => void;
}) {
  const projects = useProjects((s) => s.items);
  const favorites = useSettings((s) => s.favorites);
  const saved = useSettings((s) => s.iconColors);
  const review = useRef<HTMLElement>(null);
  const [query, setQuery] = useState('');
  const [starred, setStarred] = useState(false);
  const [projectId, setProjectId] = useState('');
  const [picks, setPicks] = useState<Candidate[]>([]);
  const [excluded, setExcluded] = useState<Set<string>>(() => new Set());
  const [names, setNames] = useState(() => new Map<string, string>());
  const [folder, setFolder] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [color, setColor] = useState<string>();
  const library = useMemo(
    () =>
      SITE_LIBRARY.map((s) => ({
        ...candidate(s.url, siteName(s)),
        starred: favorites.includes('site:' + s.name),
      })).sort((a, b) => Number(b.starred) - Number(a.starred)),
    [favorites],
  );
  const project =
    projects.find((p) => p.id === projectId) ?? projects.find((p) => p.links.length) ?? projects[0];
  const fromProject = useMemo(
    () => project?.links.map((link) => candidate(link.url, link.title)) ?? [],
    [project],
  );
  const q = query.trim().toLowerCase();
  const options =
    source === 'project'
      ? fromProject
      : library.filter(
          (s) =>
            (!starred || s.starred) && (!q || (s.title + ' ' + s.url).toLowerCase().includes(q)),
        );
  const existing = useMemo(() => new Set(allSites([group]).map((s) => batchKey(s.url))), [group]);
  const parsed = useMemo(() => parseSites(text), [text]);
  const { sites, duplicates } = useMemo(
    () => uniqueSites([...parsed.entries, ...picks], existing),
    [parsed, picks, existing],
  );
  const keys = new Set(sites.map((s) => s.key));
  const selected = sites.filter((s) => !excluded.has(s.key));
  const count = selected.length;
  const allSelected = count > 0 && count === sites.length;
  const canGroup = count >= 2;
  const asFolder = canGroup && folder;
  function check(site: Candidate, checked: boolean) {
    if (checked && !keys.has(site.key)) setPicks((prev) => [...prev, site]);
    setExcluded((prev) => {
      const next = new Set(prev);
      if (checked) next.delete(site.key);
      else next.add(site.key);
      return next;
    });
  }
  const pendingProject =
    source === 'project'
      ? uniqueSites(fromProject, existing).sites.filter(
          (it) => !keys.has(it.key) || excluded.has(it.key),
        )
      : [];
  function includeProject() {
    setPicks((prev) => [...prev, ...pendingProject.filter((it) => !keys.has(it.key))]);
    const next = new Set(excluded);
    for (const it of pendingProject) next.delete(it.key);
    setExcluded(next);
  }
  function submit() {
    if (!count) return;
    const items = makeSites(
      selected.map((s) => ({ ...s, title: names.get(s.key)?.trim() || s.title })),
      color,
    );
    const name = folderName.trim() || t('batch.newFolder');
    addToGroup(
      group,
      asFolder ? { id: uid('f'), type: 'folder', name, size: '1x1', children: items } : items,
      name,
    );
    onDone();
  }
  return (
    <>
      <div className="scroll-thin grid min-h-0 flex-1 gap-5 max-md:auto-rows-max overflow-y-auto p-5 md:grid-cols-[42%_1fr] md:grid-rows-[minmax(385px,1fr)] md:p-6 max-sm:p-3">
        <section className="flex min-w-0 flex-col gap-4 md:overflow-y-auto scroll-thin">
          <nav className="flex rounded-[13px] bg-soft p-1">
            {sources.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                aria-pressed={source === id}
                onClick={() => setSource(id)}
                className={cn(
                  'flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-[10px] text-[13px] font-medium transition',
                  source === id ? 'bg-panel-solid text-fg shadow-sm' : 'text-muted hover:text-fg',
                )}
              >
                <Icon size={15} />
                {t(label)}
              </button>
            ))}
          </nav>
          {source === 'paste' ? (
            <>
              <div className="relative flex min-h-[208px] flex-1 flex-col rounded-2xl bg-card p-4 shadow-[inset_0_0_0_1px_var(--panel-line)] ring-accent/40 focus-within:ring-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="site-links" className="text-[15px] font-semibold">
                    {t('batch.pasteTitle')}
                  </label>
                  {text && (
                    <button className="text-xs text-accent" onClick={() => setText('')}>
                      {t('common.clear')}
                    </button>
                  )}
                </div>
                <p id="link-hint" className="mt-1 text-xs leading-5 text-muted">
                  {t('batch.hint')}
                </p>
                <textarea
                  id="site-links"
                  data-autofocus
                  aria-label={t('batch.paste')}
                  aria-describedby="link-hint"
                  value={text}
                  spellCheck={false}
                  placeholder={t('batch.placeholder')}
                  onChange={(e) => setText(e.target.value)}
                  className="scroll-thin mt-3 min-h-24 w-full flex-1 resize-none border-t border-line bg-transparent py-3 text-sm leading-6 outline-none placeholder:text-faint"
                />
                <p className="text-[11px] text-muted">{t('batch.privacy')}</p>
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between text-[13px]">
                  <span className="font-medium">{t('batch.choose')}</span>
                  <button className="text-xs text-accent" onClick={() => setSource('library')}>
                    {t('site.all')} →
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {library
                    .filter((s) => !existing.has(s.key))
                    .slice(0, 6)
                    .map((s) => {
                      const checked = keys.has(s.key) && !excluded.has(s.key);
                      return (
                        <button
                          key={s.url}
                          aria-label={t('batch.toggle', { name: s.title })}
                          aria-pressed={checked}
                          onClick={() => check(s, !checked)}
                          className={cn(
                            'relative flex min-w-0 flex-col items-center gap-1.5 rounded-xl py-3 text-xs transition',
                            checked
                              ? 'bg-accent-soft ring-1 ring-accent'
                              : 'bg-card hover:bg-hover',
                          )}
                        >
                          <Thumbnail site={s} />
                          <span className="max-w-full truncate px-1">{s.title}</span>
                          {checked && (
                            <Check size={14} className="absolute right-1.5 top-1.5 text-accent" />
                          )}
                        </button>
                      );
                    })}
                </div>
              </div>
            </>
          ) : (
            <>
              {source === 'library' ? (
                <div className="flex gap-2">
                  <TextInput
                    className="min-w-0 flex-1"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    leading={<Search size={15} />}
                    placeholder={t('site.searchLibrary')}
                  />
                  <button
                    aria-label={t('batch.favorites')}
                    aria-pressed={starred}
                    onClick={() => setStarred(!starred)}
                    className={cn(
                      'grid size-10 place-items-center rounded-xl',
                      starred ? 'bg-amber-400/20 text-amber-500' : 'bg-field text-muted',
                    )}
                  >
                    <Star size={16} fill={starred ? 'currentColor' : 'none'} />
                  </button>
                </div>
              ) : (
                project && (
                  <select
                    value={project.id}
                    onChange={(e) => setProjectId(e.target.value)}
                    aria-label={t('batch.chooseProject')}
                    className="h-10 w-full rounded-xl bg-field px-3 text-sm"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {p.links.length}
                      </option>
                    ))}
                  </select>
                )
              )}
              {source === 'project' && project && (
                <div className="flex items-center gap-2">
                  <p className="flex-1 text-xs leading-5 text-muted">{t('batch.projectHint')}</p>
                  <Button size="sm" disabled={!pendingProject.length} onClick={includeProject}>
                    {t('batch.includeAll')}
                  </Button>
                </div>
              )}
              <div className="scroll-thin min-h-0 space-y-1.5 overflow-y-auto max-md:max-h-60">
                {options.map((s) => {
                  const exists = existing.has(s.key);
                  const checked = keys.has(s.key) && !excluded.has(s.key);
                  return (
                    <button
                      key={s.url}
                      disabled={exists}
                      aria-label={t('batch.toggle', { name: s.title })}
                      aria-pressed={checked}
                      onClick={() => check(s, !checked)}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-xl p-2 text-left transition disabled:opacity-60',
                        checked ? 'bg-accent-soft' : 'bg-card enabled:hover:bg-hover',
                      )}
                    >
                      <Thumbnail site={s} />
                      <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
                        {s.title}
                        <span className="block truncate text-xs font-normal text-muted">
                          {s.url}
                        </span>
                      </span>
                      {exists ? (
                        <span className="text-xs text-muted">{t('batch.existing')}</span>
                      ) : checked ? (
                        <Minus size={16} className="text-accent" />
                      ) : (
                        <Plus size={16} className="text-muted" />
                      )}
                    </button>
                  );
                })}
                {!options.length && (
                  <EmptyResults
                    message={
                      source === 'project'
                        ? t('batch.emptyProjects')
                        : starred && !q
                          ? t('batch.noStars')
                          : t('site.notFound', { q: query })
                    }
                  />
                )}
              </div>
            </>
          )}
        </section>
        <section
          ref={review}
          className="flex min-h-60 min-w-0 flex-col rounded-[18px] bg-card shadow-[inset_0_0_0_1px_var(--panel-line)] md:min-h-0"
        >
          <div className="flex items-center gap-2 border-b border-line px-4 py-3.5">
            <Layers size={16} className="text-accent" />
            <h3 className="text-[15px] font-semibold">{t('batch.preview')}</h3>
            <span
              aria-live="polite"
              className="rounded-md bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent"
            >
              {count} / {sites.length}
            </span>
            {sites.length > 0 && (
              <button
                className="ml-auto text-xs text-accent"
                onClick={() => setExcluded(allSelected ? keys : new Set())}
              >
                {t(allSelected ? 'batch.none' : 'batch.selectAll')}
              </button>
            )}
          </div>
          {(duplicates > 0 || parsed.invalid > 0) && (
            <div
              className="flex flex-wrap gap-x-3 bg-soft px-4 py-2 text-xs text-muted"
              role="status"
            >
              {duplicates > 0 && <span>{t('batch.duplicates', { n: duplicates })}</span>}
              {parsed.invalid > 0 && <span>{t('batch.bad', { n: parsed.invalid })}</span>}
            </div>
          )}
          {sites.length ? (
            <div className="scroll-thin min-h-0 md:flex-1 max-md:flex-none divide-y divide-line md:overflow-auto px-4">
              {sites.map((s) => {
                const checked = !excluded.has(s.key);
                return (
                  <div key={s.key} className="flex items-center gap-3 py-3">
                    <input
                      type="checkbox"
                      className="size-4 cursor-pointer accent-accent"
                      checked={checked}
                      onChange={() => check(s, !checked)}
                      aria-label={t('batch.toggle', { name: s.title })}
                    />
                    <Thumbnail
                      site={{ ...s, title: names.get(s.key)?.trim() || s.title }}
                      color={color}
                    />
                    <div className={cn('min-w-0 flex-1', !checked && 'opacity-50')}>
                      <input
                        aria-label={t('batch.rename', { name: s.title })}
                        className="w-full rounded bg-transparent px-1 py-0.5 text-[13.5px] font-medium outline-none hover:bg-soft focus:bg-field focus:ring-1 focus:ring-accent"
                        value={names.get(s.key) ?? s.title}
                        placeholder={s.title}
                        maxLength={80}
                        onChange={(e) => setNames(new Map(names).set(s.key, e.target.value))}
                      />
                      <div title={s.url} className="truncate px-1 text-[11.5px] text-muted">
                        {s.url}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex min-h-40 flex-1 flex-col items-center justify-center gap-2 px-6 py-6 text-center">
              <div className="mb-3 flex items-center justify-center">
                {[Globe, Link2, LayoutGrid].map((Icon, i) => (
                  <div
                    key={i}
                    className={cn(
                      'grid size-12 place-items-center rounded-2xl shadow-md ring-1 ring-line',
                      i === 1
                        ? 'z-10 -mx-1 -translate-y-2 bg-[#ffcf65] text-[#243451]'
                        : i === 0
                          ? '-rotate-12 bg-panel-solid text-accent'
                          : 'rotate-12 bg-panel-solid text-emerald-500',
                    )}
                  >
                    <Icon size={22} />
                  </div>
                ))}
              </div>
              <div className="text-sm font-semibold">
                {t(
                  duplicates ? 'batch.allAdded' : parsed.invalid ? 'batch.noLinks' : 'batch.empty',
                )}
              </div>
              <p className="text-xs leading-5 text-muted">{t('batch.emptyHint')}</p>
            </div>
          )}
          <div className="space-y-4 border-t border-line p-4">
            <div className="flex flex-wrap items-center gap-2.5 text-[13px] font-medium">
              {t('batch.style')}
              <button
                aria-pressed={!color}
                onClick={() => setColor(undefined)}
                className={cn(
                  'rounded-lg px-2 py-1 text-xs',
                  !color ? 'bg-accent-soft text-accent' : 'bg-soft text-muted',
                )}
              >
                {t('batch.auto')}
              </button>
              <div className="scroll-none flex max-w-full items-center gap-2.5 overflow-x-auto p-1">
                {[...new Set([...saved, ...colors])].map((c) => (
                  <button
                    key={c}
                    aria-label={t('batch.applyColor', { color: c })}
                    title={c}
                    aria-pressed={color === c}
                    onClick={() => setColor(c)}
                    style={{ background: c }}
                    className={cn(
                      'size-5 shrink-0 rounded-full shadow-[inset_0_0_0_1px_#0002]',
                      color === c && 'ring-2 ring-accent ring-offset-2 ring-offset-panel-solid',
                    )}
                  />
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              <Switch
                checked={asFolder}
                onChange={setFolder}
                label={t('batch.folder')}
                disabled={!canGroup}
              />
              {t('batch.folder')}
              {!canGroup && <span className="text-xs text-muted">{t('batch.folderHint')}</span>}
              {asFolder && (
                <TextInput
                  aria-label={t('batch.folderName')}
                  leading={<FolderPlus size={14} />}
                  value={folderName}
                  onChange={(e) => setFolderName(e.target.value)}
                  maxLength={40}
                  placeholder={t('batch.newFolder')}
                  className="ml-auto min-w-32 flex-1"
                />
              )}
            </div>
          </div>
        </section>
      </div>
      <div className="flex shrink-0 items-center justify-end gap-3 border-t border-line px-6 py-3.5 max-sm:px-3">
        <button
          disabled={!sites.length}
          className="mr-auto px-2 text-[13px] text-accent disabled:opacity-40 md:hidden"
          onClick={() => review.current?.scrollIntoView({ block: 'start' })}
        >
          {t('batch.review')}
        </button>
        <Button variant="primary" disabled={!count} onClick={submit}>
          <Plus size={15} />
          {t('batch.submit', { n: count })}
        </Button>
      </div>
    </>
  );
}
