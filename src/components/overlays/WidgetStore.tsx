import { Suspense, useMemo, useRef, useState, useLayoutEffect } from 'react';
import { Check, Plus, GripVertical, Maximize2, Minimize2, ArrowLeft } from 'lucide-react';
import { uid, cn } from '@/lib/utils';
import { fuzzyScore } from '@/lib/fuzzy';
import { beginWidgetDrag } from './widgetDrag';
import { useUI, type WidgetDrop } from '@/store/ui';
import { useData } from '@/store/data';
import { useSettings } from '@/store/settings';
import {
  parseSize,
  type Group,
  type WidgetItem,
  type TileSize,
  type WidgetKind,
} from '@/store/types';
import {
  SIZE_LABEL,
  WIDGET_CATEGORIES,
  WIDGET_LIST,
  type WidgetCategory,
  type WidgetDef,
} from '@/widgets/registry';
import { getLang, t } from '@/i18n';
import { Favorite } from './Favorites';
import { addToGroup, FilterBar, EmptyResults } from './addControls';

type Cat = 'all' | 'favorites' | WidgetCategory;
export function WidgetStore({
  group,
  visible,
  expanded,
  keepOpen,
  setExpanded,
}: {
  group: Group;
  visible: boolean;
  expanded: WidgetKind | null;
  keepOpen: boolean;
  setExpanded: (kind: WidgetKind | null) => void;
}) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<Cat>('all');
  const [sizes, setSizes] = useState<Partial<Record<WidgetKind, TileSize>>>({});
  const scroller = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const wasExpanded = useRef<WidgetKind | null>(null);
  useLayoutEffect(() => {
    if (expanded) back.current?.focus({ preventScroll: true });
    else if (visible && wasExpanded.current)
      scroller.current
        ?.querySelector<HTMLButtonElement>('[data-expand="' + wasExpanded.current + '"]')
        ?.focus({ preventScroll: true });
    wasExpanded.current = expanded;
  }, [expanded, visible]);
  const available = useMemo(
    () => WIDGET_LIST.filter((d) => !d.langs || d.langs.includes(getLang())),
    [],
  );
  const favorites = useSettings((s) => s.favorites);
  const categories: Cat[] = [
    'all',
    'favorites',
    ...WIDGET_CATEGORIES.filter((c) => available.some((d) => d.category === c)),
  ];
  const list = available
    .filter((d) =>
      cat === 'favorites'
        ? favorites.includes('widget:' + d.kind)
        : cat === 'all' || cat === d.category,
    )
    .map((d) => {
      const q = query.trim();
      const score = !q
        ? 0
        : Math.max((fuzzyScore(q, d.name) ?? -Infinity) + 100, fuzzyScore(q, d.desc) ?? -Infinity);
      return { d, score };
    })
    .filter((x) => Number.isFinite(x.score))
    .sort((a, b) => b.score - a.score);
  const counts: Partial<Record<WidgetKind, number>> = {};
  for (const item of group.items)
    if (item.type === 'widget') counts[item.kind] = (counts[item.kind] ?? 0) + 1;
  const detail = available.find((d) => d.kind === expanded);
  const renderCard = (d: WidgetDef, large = false) => (
    <WidgetCard
      key={d.kind}
      def={d}
      keepOpen={keepOpen}
      group={group}
      count={counts[d.kind] ?? 0}
      visible={visible && (large || !detail)}
      large={large}
      toggle={() => setExpanded(large ? null : d.kind)}
      size={sizes[d.kind] ?? d.defaultSize}
      onSize={(s) => setSizes((prev) => ({ ...prev, [d.kind]: s }))}
    />
  );
  return (
    <>
      {detail && (
        <div className="scroll-thin min-h-0 flex-1 overflow-auto px-6 pb-5 max-sm:px-3">
          <button
            ref={back}
            className="my-3 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-hover hover:text-fg"
            onClick={() => setExpanded(null)}
          >
            <ArrowLeft size={16} />
            {t('common.back')}
          </button>
          <div className="mx-auto max-w-[660px]">{renderCard(detail, true)}</div>
        </div>
      )}
      <div className={detail ? 'hidden' : 'flex min-h-0 flex-1 flex-col'}>
        <FilterBar
          categories={categories}
          category={cat}
          onCategory={(c) => {
            setCat(c);
            scroller.current?.scrollTo(0, 0);
          }}
          label={(c) => (c === 'favorites' ? t('batch.favorites') : t(`widgets.cat.${c}`))}
          query={query}
          onQuery={(q) => {
            setQuery(q);
            scroller.current?.scrollTo(0, 0);
          }}
          placeholder={t('widgets.search')}
        />
        <div
          className="scroll-thin min-h-0 flex-1 overflow-y-auto px-6 pb-6 max-sm:px-4"
          ref={scroller}
        >
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(268px,100%),1fr))] gap-4">
            {list.map(({ d }) => renderCard(d))}
            {!list.length && (
              <EmptyResults
                message={t(cat === 'favorites' && !query ? 'batch.noStars' : 'widgets.empty')}
              />
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function WidgetCard({
  def,
  keepOpen,
  group,
  count,
  size,
  onSize,
  visible,
  large,
  toggle,
}: {
  large: boolean;
  toggle: () => void;
  def: WidgetDef;
  keepOpen: boolean;
  group: Group;
  count: number;
  size: TileSize;
  onSize: (s: TileSize) => void;
  visible: boolean;
}) {
  const style = useSettings((s) => s.widgetStyle);
  const { cols, rows } = parseSize(size);
  const w = cols * 94 - 34,
    h = rows * 94 - 34;
  const stage = useRef<HTMLDivElement>(null);
  const [stageWidth, setStageWidth] = useState(320);
  useLayoutEffect(() => {
    if (!large || !stage.current) return;
    const observer = new ResizeObserver((entries) => setStageWidth(entries[0].contentRect.width));
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, [large]);
  const scale = large
    ? Math.min(1.35, 410 / h, Math.max(100, stageWidth - 32) / w)
    : Math.min(136 / h, 244 / w);
  function createItem(): WidgetItem {
    return { id: uid('w'), type: 'widget', kind: def.kind, size };
  }
  function add(drop?: WidgetDrop) {
    const item = drop?.item ?? createItem();
    if (item.kind === 'countdown') useData.getState().updateCountdowns(item.id, () => []);
    addToGroup(group, item, def.name, drop);
    if (drop && !keepOpen) useUI.getState().closeModal();
  }
  const drag = (e: React.PointerEvent<HTMLButtonElement>) =>
    beginWidgetDrag(e, group, createItem(), add);
  const Comp = def.component;
  const sample = [
    'weather',
    'todo',
    'notes',
    'fx',
    'reading',
    'hot',
    'trending',
    'custom',
    'countdown',
  ].includes(def.kind);
  return (
    <article
      aria-label={def.name}
      className="group/widget min-w-0 overflow-hidden rounded-[19px] bg-card p-2 shadow-[0_1px_3px_#1524430a,inset_0_0_0_1px_var(--panel-line)] transition-shadow hover:shadow-[0_5px_16px_#15244313,inset_0_0_0_1px_var(--panel-line)]"
    >
      <div
        ref={stage}
        className={cn(
          'widget-stage relative grid place-items-center overflow-hidden rounded-[13px]',
          large ? 'h-[438px]' : 'h-[166px]',
        )}
        style={{ background: def.tint }}
      >
        {sample && (
          <span className="absolute left-3 top-2 rounded-md bg-black/30 px-1.5 py-0.5 text-[10px] font-medium text-white">
            {t('add.sample')}
          </span>
        )}
        <button
          data-expand={def.kind}
          onPointerDown={drag}
          onClick={toggle}
          aria-label={t(large ? 'add.shrink' : 'add.expand', { name: def.name })}
          className="absolute inset-0 z-10 touch-pan-y cursor-grab rounded-[13px] focus-visible:outline-offset-[-3px]"
        >
          <span
            aria-hidden
            className="absolute bottom-2 left-1/2 flex -translate-x-1/2 touch-none items-center gap-1 whitespace-nowrap rounded-full bg-black/45 py-1 pl-1.5 pr-2.5 text-[11px] font-medium text-white backdrop-blur-md transition [@media(hover:hover)]:opacity-0 group-hover/widget:opacity-100 group-focus-within/widget:opacity-100"
          >
            <GripVertical size={13} />
            {t('add.drag')}
          </span>
          <span className="absolute right-2 top-2 grid size-7 place-items-center rounded-lg bg-black/20 text-white opacity-80 transition hover:bg-black/40 [@media(hover:hover)]:opacity-0 group-hover/widget:opacity-100 group-focus-within/widget:opacity-100">
            {large ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </span>
        </button>
        {visible && (
          <div
            inert
            aria-hidden
            className="pointer-events-none relative"
            style={{ width: w * scale, height: h * scale }}
            key={size}
          >
            <div
              className="wskin widget-sample absolute left-0 top-0 origin-top-left"
              data-wstyle={style}
              style={{
                width: w,
                height: h,
                transform: 'scale(' + scale + ')',
                ['--wradius' as string]: '22px',
              }}
            >
              <Suspense fallback={<div className="wcard size-full" />}>
                <Comp id={'preview-' + def.kind} preview size={size} cols={cols} rows={rows} />
              </Suspense>
            </div>
          </div>
        )}
      </div>
      <div className="px-2 pb-1.5 pt-2.5">
        <div className="flex items-center gap-2">
          <h3 className="text-[15px] font-semibold">{def.name}</h3>
          {count > 0 && (
            <span className="inline-flex items-center gap-0.5 text-[11px] text-muted">
              <Check size={12} />
              {t('widgets.inUse', { n: count })}
            </span>
          )}
          <div className="ml-auto -mr-1 -my-1">
            <Favorite id={'widget:' + def.kind} name={def.name} />
          </div>
        </div>
        <p className="mt-0.5 truncate text-[12px] text-muted" title={def.desc}>
          {def.desc}
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-1">
          <div className="inline-flex items-center gap-0.5 rounded-[9px] bg-soft p-0.5">
            {def.sizes.map((s) => (
              <button
                key={s}
                aria-pressed={s === size}
                onClick={() => onSize(s)}
                className={cn(
                  'h-6 rounded-[7px] px-2 text-xs font-medium tabular-nums transition',
                  s === size
                    ? 'bg-panel-solid text-fg shadow-sm ring-1 ring-line'
                    : 'text-muted hover:text-fg',
                )}
              >
                {SIZE_LABEL[s]}
              </button>
            ))}
          </div>
          <button
            onPointerDown={drag}
            onClick={() => add()}
            className="inline-flex touch-none h-[30px] items-center gap-1 rounded-[10px] bg-accent-soft px-3 text-[13px] font-semibold text-accent transition hover:bg-accent hover:text-white active:scale-95"
          >
            <Plus size={14} strokeWidth={2.5} />
            {t('common.add')}
          </button>
        </div>
      </div>
    </article>
  );
}
