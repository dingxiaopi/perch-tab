import { useEffect, useMemo, useRef, useState } from 'react';
import { Favorite, SaveColor, SavedColors } from './Favorites';
import { addToGroup, FilterBar, EmptyResults } from './addControls';
import { useSettings } from '@/store/settings';
import { gradientById } from '@/data/wallpapers';
import { parseSites } from '@/lib/siteBatch';
import { iconLetters } from '@/lib/icons';
import {
  Check,
  Link2,
  Plus,
  Upload,
  Image as ImageIcon,
  Globe,
  Sparkles,
  Type,
  Pencil,
  Loader2,
} from 'lucide-react';
import { Button, ColorDots, Segmented, TextInput } from '@/components/ui/controls';
import { Modal } from '@/components/ui/Modal';
import { SiteIcon } from '@/components/shell/SiteIcon';
import {
  lookupBrand,
  SITE_CATEGORIES,
  SITE_LIBRARY,
  siteDesc,
  siteName,
  type LibrarySite,
  type SiteCategory,
} from '@/data/sites';
import { homeShortcuts } from '@/data/defaults';
import { allSites, findItem } from '@/lib/layout';
import { guessName, hostOf, normalizeUrl, urlKey, looksLikeUrl } from '@/lib/url';
import { cn, fileToDataUrl, uid } from '@/lib/utils';
import { useDesktop, activeGroup } from '@/store/desktop';
import type { Group, IconMode, SiteIcon as SiteIconSpec, SiteItem } from '@/store/types';
import { useUI } from '@/store/ui';
import { deleteItem } from '@/components/shell/actions';
import { t } from '@/i18n';
import { LocalIconPicker } from './LocalIconPicker';

const QUICK_STYLES = [
  ['add.original', undefined],
  ['add.mono', '#20283a'],
  ['add.sun', '#ffd065'],
  ['add.mist', '#5865de'],
  ['add.jade', '#137864'],
] as const;

const COLORS = [
  '#1c1c1e',
  '#4f7cff',
  '#0a84ff',
  '#30b0c7',
  '#34c759',
  '#ffcc00',
  '#ff9500',
  '#ff3b30',
  '#ff2d55',
  '#af52de',
  '#5856d6',
  '#ffffff',
];

export function SiteEditor({ siteId }: { siteId: string }) {
  const close = useUI((s) => s.closeModal);
  const existing = useDesktop((s) => findItem(s.groups, siteId));
  const group = useDesktop(activeGroup);
  return (
    <Modal onClose={close} title={t('site.edit')} width={800}>
      {existing?.type === 'site' ? (
        <CustomForm existing={existing} group={group} onDone={close} />
      ) : (
        <div className="p-6">{t('site.invalidUrl')}</div>
      )}
    </Modal>
  );
}

export function CustomForm({
  existing,
  group,
  onDone,
  onDirty,
  initialUrl = '',
  onPasteLinks,
}: {
  existing?: SiteItem;
  group: Group;
  onDone: () => void;
  onDirty?: () => void;
  initialUrl?: string;
  onPasteLinks?: (text: string) => void;
}) {
  const [url, setUrl] = useState(existing?.url ?? initialUrl);
  const [name, setName] = useState(existing?.name);
  const [icon, setIcon] = useState<SiteIconSpec>(existing?.icon ?? { mode: 'auto' });
  const [invalid, setInvalid] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [loadedSrc, setLoadedSrc] = useState('');
  const [settledUrl, setSettledUrl] = useState(existing?.url ?? initialUrl);
  useEffect(() => {
    const timer = setTimeout(() => setSettledUrl(url), 400);
    return () => clearTimeout(timer);
  }, [url]);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [browse, setBrowse] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const urlRef = useRef<HTMLInputElement>(null);
  const global = useSettings((s) => s.wallpaper);
  const gradient = group.gradient ?? (global.type === 'gradient' ? global.value : 'aurora');
  const normalized = normalizeUrl(url);
  const brand = normalized ? lookupBrand(hostOf(normalized)) : null;
  const previewUrl =
    normalized && (brand || (settledUrl === url && looksLikeUrl(url))) ? normalized : '';
  const suggested = brand?.name
    ? siteName({ name: brand.name })
    : normalized
      ? guessName(normalized)
      : '';
  const finalName = name?.trim() || suggested || url.trim();
  const siteKeys = useMemo(() => new Set(allSites([group]).map((s) => urlKey(s.url))), [group]);
  const duplicate = !existing && normalized && siteKeys.has(urlKey(normalized));
  const local = icon.src?.startsWith('data:image/');
  const imageOk = icon.src && (local || /^https?:\/\//i.test(icon.src));
  const update = (patch: Partial<SiteIconSpec>) => {
    onDirty?.();
    if ('src' in patch || 'mode' in patch) setImageError(false);
    setIcon((prev) => ({ ...prev, ...patch }));
  };
  const upload = async (file?: File) => {
    if (!file || busy) return;
    onDirty?.();
    setBusy(true);
    try {
      const src = await fileToDataUrl(file);
      update({ mode: 'image', src });
    } catch {
      setImageError(true);
    } finally {
      setBusy(false);
    }
  };
  const save = () => {
    if (busy) return;
    if (!normalized) {
      setInvalid(true);
      urlRef.current?.focus();
      return;
    }
    if (icon.mode === 'image' && (!imageOk || imageError)) {
      setImageError(true);
      return;
    }
    if (icon.mode === 'image' && loadedSrc !== icon.src) return;
    const chosen: SiteIconSpec = { mode: icon.mode, bg: icon.bg };
    if (icon.mode === 'image') chosen.src = icon.src;
    if (icon.mode === 'text') chosen.text = icon.text?.trim() || iconLetters(finalName, 2);
    const values = { name: finalName.slice(0, 80), url: normalized, icon: chosen };
    if (existing) {
      const desk = useDesktop.getState();
      desk.checkpoint();
      desk.updateItem<SiteItem>(existing.id, values);
      useUI.getState().toast(t('common.saved'));
    } else addToGroup(group, { ...values, type: 'site', id: uid('s') }, values.name);
    onDone();
  };
  const enter = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) save();
  };
  return (
    <>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
        <div
          className={cn(
            'mx-auto grid w-full max-w-[868px] items-start gap-7 px-6 pb-6 md:grid-cols-[32%_1fr] max-md:gap-4 max-sm:px-4',
            existing ? 'pt-2' : 'pt-9 max-md:pt-4',
          )}
        >
          <div className="min-w-0 md:sticky md:top-5">
            <div
              className="relative flex h-44 flex-col items-center justify-center gap-2 overflow-hidden rounded-[20px] shadow-inner md:h-[308px]"
              style={{ background: gradientById(gradient).css }}
            >
              <div className="absolute inset-0 bg-black/15" />
              <div className="grain absolute inset-0" />
              <div className="absolute left-4 top-3 text-[12px] font-medium text-white/85">
                {t('add.preview')}
              </div>
              <div
                className="relative size-[78px] shadow-[0_12px_28px_-6px_#0005]"
                style={{ borderRadius: 'var(--radius)' }}
              >
                {(!normalized && icon.mode === 'auto' && !icon.bg) ||
                (icon.mode === 'image' && !imageOk) ? (
                  <div
                    className="grid size-full place-items-center bg-white/20 text-white shadow-[inset_0_0_0_1px_#fff6] backdrop-blur-md"
                    style={{ borderRadius: 'inherit' }}
                  >
                    <Globe size={40} strokeWidth={1.4} />
                  </div>
                ) : (
                  <SiteIcon
                    key={hostOf(normalized ?? '') + icon.mode}
                    name={finalName || t('app.name')}
                    icon={icon}
                    url={icon.mode === 'auto' ? previewUrl : (normalized ?? '')}
                    onImageLoad={() => setLoadedSrc(icon.src ?? '')}
                    onImageError={() => setImageError(true)}
                  />
                )}
              </div>
              <div className="text-on-wall relative max-w-[82%] truncate text-[13px] font-medium text-white">
                {name?.trim() || suggested || t('add.untitled')}
              </div>
              {normalized && (
                <div className="absolute bottom-3 max-w-[90%] truncate text-[12px] text-white/80">
                  {hostOf(normalized)}
                </div>
              )}
            </div>
            {normalized && (
              <div className="mt-4">
                <div className="mb-2.5 text-[13px] font-medium">{t('add.styles')}</div>
                <div className="flex gap-2.5">
                  {QUICK_STYLES.map(([label, bg]) => {
                    const variant: SiteIconSpec = bg
                      ? { mode: 'text', bg, text: icon.text }
                      : { mode: 'auto' };
                    const selected = icon.mode === variant.mode && icon.bg === bg;
                    return (
                      <button
                        key={label}
                        aria-label={t(label)}
                        title={t(label)}
                        aria-pressed={selected}
                        className={cn(
                          'aspect-square min-w-0 max-w-10 flex-1 rounded-[var(--radius)] shadow-sm transition hover:-translate-y-0.5',
                          selected && 'ring-2 ring-accent ring-offset-2 ring-offset-panel-solid',
                        )}
                        onClick={() => update({ mode: variant.mode, bg })}
                      >
                        <SiteIcon name={finalName} icon={variant} url={previewUrl} />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-5 rounded-[18px] bg-card p-5 shadow-[inset_0_0_0_1px_var(--panel-line)] max-sm:p-3.5">
            <Field label={t('site.url')}>
              <TextInput
                data-autofocus
                ref={urlRef}
                leading={<Link2 size={16} />}
                aria-label={t('site.url')}
                aria-invalid={invalid}
                onPaste={(e) => {
                  if (!onPasteLinks) return;
                  const text = e.clipboardData.getData('text/plain');
                  if (parseSites(text).entries.length < 2) return;
                  e.preventDefault();
                  onPasteLinks(text);
                }}
                value={url}
                placeholder={t('site.urlPlaceholder')}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setInvalid(false);
                  onDirty?.();
                }}
                onKeyDown={enter}
              />
              {invalid && (
                <p role="alert" className="mt-1 text-xs text-red-500">
                  {t('site.invalidUrl')}
                </p>
              )}
              {duplicate && <p className="mt-1 text-xs text-muted">{t('add.duplicate')}</p>}
            </Field>
            <Field label={t('site.name')}>
              <TextInput
                aria-label={t('site.name')}
                value={name ?? suggested}
                maxLength={80}
                placeholder={t('site.namePlaceholder')}
                onChange={(e) => {
                  setName(e.target.value);
                  onDirty?.();
                }}
                onKeyDown={enter}
              />
            </Field>
            <Field label={t('site.icon')}>
              <Segmented
                value={icon.mode}
                onChange={(mode: IconMode) => update({ mode })}
                options={[
                  {
                    value: 'auto',
                    label: (
                      <>
                        <Sparkles size={14} />
                        {t('site.icon.auto')}
                      </>
                    ),
                  },
                  {
                    value: 'text',
                    label: (
                      <>
                        <Type size={14} />
                        {t('site.icon.text')}
                      </>
                    ),
                  },
                  {
                    value: 'image',
                    label: (
                      <>
                        <ImageIcon size={14} />
                        {t('site.icon.image')}
                      </>
                    ),
                  },
                ]}
                className="w-full"
              />
              {icon.mode === 'text' && (
                <TextInput
                  className="mt-3"
                  value={icon.text ?? ''}
                  maxLength={4}
                  placeholder={t('site.textPlaceholder')}
                  onChange={(e) => update({ text: e.target.value })}
                  onKeyDown={enter}
                />
              )}
              {icon.mode === 'image' && (
                <>
                  <button
                    disabled={busy}
                    onClick={() => fileRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragging(false);
                      void upload(e.dataTransfer.files[0]);
                    }}
                    className={cn(
                      'mt-3 flex h-16 w-full items-center justify-center gap-2 rounded-xl border border-dashed text-[13px] transition hover:border-accent hover:text-accent',
                      dragging
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-faint text-muted',
                    )}
                  >
                    {busy ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : local ? (
                      <Check size={16} />
                    ) : (
                      <Upload size={16} />
                    )}
                    {t(local ? 'add.imageReady' : 'add.imageHint')}
                  </button>
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    ref={fileRef}
                    onChange={(e) => {
                      void upload(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  <TextInput
                    className="mt-2"
                    value={local ? '' : (icon.src ?? '')}
                    placeholder={t('site.imagePlaceholder')}
                    onChange={(e) => update({ src: e.target.value.trim() })}
                    onKeyDown={enter}
                  />
                  {imageError && (
                    <p role="alert" className="mt-1 text-xs text-red-500">
                      {t('add.badImage')}
                    </p>
                  )}
                  <div className="mt-2 text-[12px] text-accent">
                    <button type="button" aria-expanded={browse} onClick={() => setBrowse(!browse)}>
                      {t('add.appIcons')}
                    </button>
                    {browse && <LocalIconPicker onPick={(src) => update({ src, bg: undefined })} />}
                  </div>
                </>
              )}
            </Field>
            <Field label={t(icon.mode === 'auto' ? 'site.bgAuto' : 'site.bg')}>
              <ColorDots value={icon.bg} colors={COLORS} onChange={(bg) => update({ bg })} />
              <SavedColors value={icon.bg} onChange={(bg) => update({ bg })} />
              {icon.bg && (
                <div className="mt-3 flex items-center gap-4">
                  <SaveColor color={icon.bg.toLowerCase()} />
                  <button
                    onClick={() => update({ bg: undefined })}
                    className="text-xs text-accent hover:underline"
                  >
                    {t('site.bgReset')}
                  </button>
                </div>
              )}
            </Field>
          </div>
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-line px-6 py-4">
        {existing && (
          <Button
            variant="danger"
            className="mr-auto"
            onClick={() => {
              deleteItem(existing.id);
              onDone();
            }}
          >
            {t('common.delete')}
          </Button>
        )}
        <Button variant="ghost" onClick={onDone}>
          {t('common.cancel')}
        </Button>
        <Button
          variant="primary"
          disabled={
            !url.trim() ||
            busy ||
            !!(icon.mode === 'image' && imageOk && !imageError && loadedSrc !== icon.src)
          }
          onClick={save}
        >
          {t(existing ? 'common.save' : duplicate ? 'add.again' : 'common.add')}
        </Button>
      </div>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 text-[13px] font-medium">{label}</div>
      {children}
    </div>
  );
}

export function Library({ group, customize }: { group: Group; customize: (url: string) => void }) {
  const [cat, setCat] = useState<SiteCategory | 'all' | 'favorites' | 'home'>('all');
  const favorites = useSettings((s) => s.favorites);
  const [query, setQuery] = useState('');
  const scroller = useRef<HTMLDivElement>(null);
  const added = useMemo(() => new Set(allSites([group]).map((site) => urlKey(site.url))), [group]);
  const q = query.trim().toLowerCase();
  const picks = Object.values(homeShortcuts()).flat();
  const sites = SITE_LIBRARY.filter(
    (s) =>
      (cat === 'favorites'
        ? favorites.includes('site:' + s.name)
        : cat === 'home'
          ? picks.includes(s.name)
          : cat === 'all' || cat === s.cat) &&
      (!q ||
        [s.name, siteName(s), s.url, s.desc, siteDesc(s)].some((value) =>
          value.toLowerCase().includes(q),
        )),
  );
  const makeItem = (s: LibrarySite): SiteItem => ({
    id: uid('s'),
    type: 'site',
    name: siteName(s),
    url: s.url,
    icon: { mode: 'auto' },
  });
  const add = (s: LibrarySite) => addToGroup(group, makeItem(s), siteName(s));
  const bundle = (cat === 'home' || cat === '浏览器') && !q;
  if (cat === 'home') sites.sort((a, b) => picks.indexOf(a.name) - picks.indexOf(b.name));
  const missing = bundle ? sites.filter((site) => !added.has(urlKey(site.url))) : [];
  return (
    <>
      <FilterBar
        categories={['all', 'favorites', 'home', ...SITE_CATEGORIES] as const}
        category={cat}
        onCategory={(c) => {
          setCat(c);
          scroller.current?.scrollTo(0, 0);
        }}
        label={(c) =>
          c === 'favorites'
            ? t('batch.favorites')
            : c === 'all'
              ? t('site.all')
              : c === 'home'
                ? t('site.home')
                : t(`cat.${c}`)
        }
        query={query}
        onQuery={(value) => {
          setQuery(value);
          scroller.current?.scrollTo(0, 0);
        }}
        placeholder={t('site.searchLibrary')}
      />
      <div
        ref={scroller}
        className="scroll-thin min-h-0 flex-1 overflow-y-auto px-6 pb-6 max-sm:px-4"
      >
        {bundle && missing.length > 0 && (
          <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl bg-accent-soft p-3">
            <span className="text-[13px]">{t('site.homeHint')}</span>
            <Button
              size="sm"
              variant="primary"
              onClick={() => addToGroup(group, missing.map(makeItem), t('site.home'))}
            >
              <Plus size={15} />
              {t('site.addMissing', { n: missing.length })}
            </Button>
          </div>
        )}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(268px,100%),1fr))] gap-3">
          {sites.map((s) => {
            const hasSite = added.has(urlKey(s.url));
            const name = siteName(s);
            return (
              <div
                key={s.url}
                className="group flex items-center gap-2 rounded-[16px] bg-card p-3 shadow-[inset_0_0_0_1px_var(--panel-line)] transition hover:shadow-[0_4px_12px_#0c1c360c,inset_0_0_0_1px_var(--panel-line)]"
              >
                <button
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left"
                  title={t('add.customize', { name })}
                  aria-label={t('add.customize', { name })}
                  onClick={() => customize(s.url)}
                >
                  <div className="size-11 shrink-0">
                    <SiteIcon name={name} url={s.url} icon={{ mode: 'auto' }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-semibold">{name}</div>
                    <div className="mt-0.5 truncate text-[12px] text-muted">{siteDesc(s)}</div>
                  </div>
                  <Pencil
                    size={14}
                    className="shrink-0 text-muted transition hover:text-accent [@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                  />
                </button>
                <Favorite id={'site:' + s.name} name={name} />
                <button
                  onClick={() => add(s)}
                  disabled={hasSite}
                  aria-label={hasSite ? t('add.added') + ' ' + name : t('site.addNamed', { name })}
                  title={hasSite ? t('add.duplicate') : t('site.addToGroup')}
                  className={cn(
                    'grid size-8 shrink-0 place-items-center rounded-[11px] transition',
                    hasSite
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      : 'bg-accent-soft text-accent hover:bg-accent hover:text-white active:scale-95',
                  )}
                >
                  {hasSite ? (
                    <Check size={16} strokeWidth={2.4} />
                  ) : (
                    <Plus size={17} strokeWidth={2.2} />
                  )}
                </button>
              </div>
            );
          })}
        </div>
        {!sites.length && (
          <EmptyResults
            message={
              cat === 'favorites' && !q ? t('batch.noStars') : t('site.notFound', { q: query })
            }
          >
            <Button size="sm" onClick={() => customize(looksLikeUrl(query) ? query.trim() : '')}>
              {t(looksLikeUrl(query) ? 'add.fromQuery' : 'widgets.nav.custom')}
            </Button>
          </EmptyResults>
        )}
      </div>
    </>
  );
}
