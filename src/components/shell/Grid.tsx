import { skinStyle } from '@/widgets/skins';
import { arrange, availableAddCell, gridColumns } from '@/lib/freeGrid';
import { memo, Suspense, useLayoutEffect, useMemo, useState, useRef } from 'react';
import { m as motion } from 'motion/react';
import { Check, Globe, LayoutGrid, Minus, Plus, PencilRuler, ListPlus } from 'lucide-react';
import { browserPage } from '@/data/sites';
import { isSafeUrl } from '@/lib/url';
import { hashString, cn } from '@/lib/utils';
import { useDesktop } from '@/store/desktop';
import { DEFAULT_SETTINGS, useSettings } from '@/store/settings';
import {
  itemSize,
  parseSize,
  type Cell,
  type DesktopItem,
  type FolderItem,
  type SiteItem,
  type WidgetItem,
} from '@/store/types';
import { useUI } from '@/store/ui';
import { hasDetail, openWidget, widgetDef, widgetRadius } from '@/widgets/registry';
import { deleteItem, itemMenu, openUrl } from './actions';
import { beginPointer } from './drag';
import { ErrorBoundary, retry } from '@/components/ui/ErrorBoundary';
import { SiteIcon } from './SiteIcon';
import { t } from '@/i18n';

export const LAYOUT_SPRING = { type: 'spring', stiffness: 520, damping: 42, mass: 0.9 } as const;

export function Grid({
  items: savedItems,
  containerId,
  inFolder = false,
  showAdd = false,
  addIndex,
  addCell,
  cols,
  free,
  positions: widePositions,
  compact,
}: {
  free?: boolean;
  positions?: Record<string, Cell>;
  compact?: Record<string, Cell>;
  items: DesktopItem[];
  containerId: string;
  inFolder?: boolean;
  showAdd?: boolean;
  addIndex?: number;
  addCell?: Cell;
  cols: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const drop = useUI((s) => (s.widgetDrop?.groupId === containerId ? s.widgetDrop : undefined));
  // 预览只参与网格排版，不挂载真实组件，也不改写桌面数据。
  const items = useMemo(() => {
    if (!drop) return savedItems;
    const preview = savedItems.slice();
    preview.splice(drop.index, 0, drop.item);
    return preview;
  }, [drop, savedItems]);
  const addDrop = useUI((s) => (s.addDrop?.groupId === containerId ? s.addDrop : undefined));
  const icon = useSettings((s) => s.iconSize);
  const gap = useSettings((s) => s.iconGap);
  // 默认主页为三个四列区。小屏只临时收紧间距和图标，保留自定义尺寸和摆放位置。
  const fitHome =
    !inFolder &&
    containerId === 'home' &&
    cols === DEFAULT_SETTINGS.maxCols &&
    icon === DEFAULT_SETTINGS.iconSize &&
    gap === DEFAULT_SETTINGS.iconGap &&
    items.some((it) => it.type === 'widget' && (it.kind === 'trending' || it.kind === 'quote')) &&
    items.some((it) => it.type === 'widget' && it.kind === 'hot');
  useLayoutEffect(() => {
    const grid = ref.current;
    if ((!free && !fitHome) || !grid) return;
    const page = grid.closest<HTMLElement>('[data-page]');
    const measure = () => {
      setWidth(grid.getBoundingClientRect().width);
      if (fitHome && page) setHeight(page.clientHeight - grid.offsetTop);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    if (fitHome && page) observer.observe(page);
    return () => observer.disconnect();
  }, [free, fitHome]);
  const count = fitHome && width ? (width >= 850 ? cols : width >= 560 ? 8 : 4) : cols;
  const columns = fitHome ? count : gridColumns(width, icon, gap);
  const positions =
    addDrop?.positions ??
    drop?.positions ??
    (columns < cols ? compact : undefined) ??
    widePositions;
  // 没有坐标时由 CSS 自动排列，首次拖动后才按格子固定。
  const cells = useMemo(
    () => (free && width && positions ? arrange(items, columns, positions) : undefined),
    [free, !!width, columns, positions, items],
  );
  let rows = 0;
  if (fitHome && count === 12) {
    if (cells)
      for (const item of items)
        rows = Math.max(rows, cells[item.id]!.row + parseSize(itemSize(item)).rows);
    else {
      const area = items.reduce((total, item) => {
        const { cols, rows } = parseSize(itemSize(item));
        return total + cols * rows;
      }, Number(!!showAdd));
      rows = Math.ceil(area / count);
    }
  }
  const fit =
    fitHome && width
      ? homeGridStyle(width, count, icon, gap, rows > 4 ? height : 0, Math.min(rows, 6))
      : {};
  // 只有几个网站的分组收起空列，保持整排居中。拖动过的分组保留空位。
  const centerSites = !cells && !inFolder && items.every((it) => it.type === 'site');
  // 兼容原双榜主页。八列时让热搜另起一行，后面的四个网站自动补齐第一组。用户挪动卡片后交回自动排布。
  const wrapFeed =
    count === 8 &&
    fitHome &&
    items[6]?.type === 'widget' &&
    items[6].kind === 'hot' &&
    items[6].size === '4x2' &&
    items.slice(0, 2).every((it) => itemSize(it) === '2x2') &&
    items.slice(2, 6).every((it) => itemSize(it) === '1x1');
  const tiles = items.map((item, index) => (
    <Tile
      placeholder={drop?.item === item}
      cell={cells ? cells[item.id] : wrapFeed && index === 6 ? { col: 0, row: 2 } : undefined}
      columns={cells ? columns : count}
      key={item.id}
      item={item}
      containerId={containerId}
      inFolder={inFolder}
    />
  ));
  if (showAdd) {
    const index = cells ? items.length : (addDrop?.index ?? addIndex ?? items.length);
    const cell = availableAddCell(addDrop?.cell ?? addCell, columns, items, cells);
    tiles.splice(
      index,
      0,
      <AddTile
        key={'add:' + containerId}
        containerId={containerId}
        cell={cell}
        dragging={!!addDrop}
      />,
    );
  }
  return (
    <div
      ref={ref}
      className="desk-grid"
      data-free-cols={free && width ? columns : undefined}
      data-drop-container={containerId}
      style={{
        ['--cols' as string]: cols,
        gridTemplateColumns: centerSites ? 'repeat(auto-fit, var(--icon))' : undefined,
        ...fit,
        width: inFolder
          ? 'min(100%, calc(var(--cols) * (var(--icon) + var(--gap)) - var(--gap)))'
          : undefined,
      }}
    >
      {tiles}
    </div>
  );
}

function homeGridStyle(
  width: number,
  count: number,
  icon: number,
  gap: number,
  height: number,
  rows: number,
) {
  const cols = DEFAULT_SETTINGS.maxCols;
  const full = cols * icon + (cols - 1) * gap;
  // 首次引导和低矮窗口会压缩桌面。每行留 22px 标签、行间至少 8px。
  // 再矮就允许滚动，避免卡片文字小到看不清。
  if (height && height < rows * (icon + gap) - gap + 22) {
    gap = Math.min(gap, 30);
    icon = Math.max(52, Math.min(icon, Math.floor((height - (rows - 1) * 8) / rows) - 22));
  }
  const scale = Math.min(1, width / (count * icon + (count - 1) * gap));
  const size = Math.min(Math.floor(width / count), Math.round(icon * Math.sqrt(scale)));
  const spacing = Math.floor((width - count * size) / (count - 1));
  const space = Math.max(0, Math.min(spacing, gap));
  return {
    '--icon': size + 'px',
    '--gap': space + 'px',
    '--widget-scale': Math.min((2 * size + space) / 154, (4 * size + 3 * space) / 342),
    gridTemplateColumns: `repeat(${count}, var(--icon))`,
    maxWidth: full + 'px',
  };
}

const Tile = memo(function Tile({
  placeholder,
  item,
  containerId,
  inFolder,
  cell,
  columns,
}: {
  placeholder?: boolean;
  cell?: Cell;
  columns?: number;
  item: DesktopItem;
  containerId: string;
  inFolder: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isDragged = useUI((s) => s.dragId === item.id);
  const isMergeTarget = useUI((s) => s.mergeTargetId === item.id);
  const editing = useUI((s) => s.editing);
  const selectable = editing && !inFolder;
  const isSelected = useUI((s) => selectable && s.selected.includes(item.id));
  const showLabels = useSettings((s) => s.showLabels);
  const { cols, rows } = parseSize(itemSize(item));
  const label = item.type === 'widget' ? item.name || widgetDef(item.kind).name : item.name;
  const delay = `${-((hashString(item.id) % 300) / 1000)}s`;

  const placement = {
    gridColumn: cell ? `${cell.col + 1} / span ${Math.min(cols, columns!)}` : `span ${cols}`,
    gridRow: cell ? `${cell.row + 1} / span ${rows}` : `span ${rows}`,
  };
  if (placeholder)
    return (
      <div
        data-widget-placeholder=""
        className="grid place-items-center rounded-2xl border-2 border-dashed border-white/90 bg-white/20 text-white shadow-lg"
        style={{ ...placement, marginBottom: 'var(--label-h)' }}
      >
        <Plus size={24} />
      </div>
    );
  return (
    <motion.div
      ref={ref}
      layout="position"
      transition={LAYOUT_SPRING}
      data-tile-id={item.id}
      data-container={containerId}
      className="tile"
      style={placement}
      onPointerDown={(e) => beginPointer(e, item.id, ref.current!)}
      onClickCapture={(e) => {
        // 多选：⌘/Ctrl/Shift 点击，或已有选中项时，点击即切换选中
        if (!selectable || (e.target as HTMLElement).closest('[data-no-select]')) return;
        const ui = useUI.getState();
        if (e.metaKey || e.ctrlKey || e.shiftKey || ui.selected.length > 0) {
          e.preventDefault();
          e.stopPropagation();
          ui.toggleSelect(item.id);
        }
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        useUI.getState().openMenu(e.clientX, e.clientY, itemMenu(item, inFolder));
      }}
    >
      <div
        className={cn('tile-wobble flex size-full flex-col', isDragged && 'opacity-0')}
        data-wide={cols > 1}
        style={{
          ['--wobble-delay' as string]: delay,
          ...widgetRadius(item.type === 'widget' ? item.radius : undefined),
        }}
      >
        <div
          data-tile-box
          className={cn(
            'tile-box transition-transform duration-200 ease-out-expo',
            isMergeTarget && 'scale-[1.12]',
            isSelected && 'tile-selected scale-[0.92]',
          )}
        >
          {isMergeTarget && item.type === 'site' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="glass absolute -inset-[14%] -z-0 rounded-[calc(var(--radius-px)*1.3)] bg-white/25"
            />
          )}
          {item.type === 'site' && <SiteTile site={item} editing={editing} />}
          {item.type === 'folder' && (
            <FolderTile folder={item} editing={editing} highlight={isMergeTarget} />
          )}
          {item.type === 'widget' && <WidgetTile widget={item} editing={editing} />}
        </div>
        {showLabels && <div className="tile-label text-on-wall">{label}</div>}
        {editing && <RemoveBadge onClick={() => deleteItem(item.id)} />}
        {selectable && (
          <SelectBadge
            selected={isSelected}
            onClick={() => useUI.getState().toggleSelect(item.id)}
          />
        )}
      </div>
    </motion.div>
  );
});

function SelectBadge({ selected, onClick }: { selected: boolean; onClick: () => void }) {
  return (
    <button
      data-no-drag
      data-no-select
      aria-label={t(selected ? 'desk.deselect' : 'desk.select')}
      aria-pressed={selected}
      data-on={selected || undefined}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        onClick();
      }}
      className={cn(
        'badge-in select-badge absolute -right-2 -top-2 z-10 flex size-[22px] items-center justify-center rounded-full shadow-[0_2px_6px_rgb(0_0_0/0.3)] transition-[background-color,opacity]',
        selected
          ? 'bg-accent text-white'
          : 'bg-[rgb(60_60_67/0.45)] text-transparent shadow-[0_2px_6px_rgb(0_0_0/0.3),inset_0_0_0_1.5px_rgb(255_255_255/0.85)] backdrop-blur-md hover:bg-[rgb(60_60_67/0.65)]',
      )}
    >
      <Check size={13} strokeWidth={3.2} />
    </button>
  );
}

function RemoveBadge({ onClick }: { onClick: () => void }) {
  return (
    <button
      data-no-drag
      aria-label={t('common.delete')}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="badge-in absolute -left-2 -top-2 z-10 flex size-[22px] items-center justify-center rounded-full bg-[rgb(60_60_67/0.72)] text-white shadow-[0_2px_6px_rgb(0_0_0/0.3),inset_0_0_0_0.5px_rgb(255_255_255/0.2)] backdrop-blur-md transition-colors hover:bg-[#ff453a]"
    >
      <Minus size={13} strokeWidth={3} />
    </button>
  );
}

function SiteTile({ site, editing }: { site: SiteItem; editing: boolean }) {
  const newTab = useSettings((s) => s.openInNewTab);
  const internal = browserPage(site.url);
  return (
    <a
      href={isSafeUrl(site.url) ? site.url : undefined}
      target={newTab ? '_blank' : undefined}
      rel="noopener noreferrer"
      draggable={false}
      title={site.name}
      onClick={(e) => {
        if (editing) {
          e.preventDefault();
          useUI.getState().openModal({ type: 'site', siteId: site.id });
        } else if (internal) {
          e.preventDefault();
          openUrl(site.url, newTab || e.ctrlKey || e.metaKey || e.shiftKey);
        }
      }}
      onAuxClick={(e) => {
        if (internal && e.button === 1) {
          e.preventDefault();
          if (!editing) openUrl(site.url, true);
        }
      }}
      className="group/site block size-full outline-none"
    >
      <div
        className="size-full shadow-[0_6px_16px_-6px_rgb(5_12_30/0.38),0_2px_5px_-2px_rgb(5_12_30/0.16)] transition-transform duration-200 ease-out-expo group-hover/site:-translate-y-0.5 group-hover/site:scale-[1.05] group-active/site:scale-95"
        style={{ borderRadius: 'var(--radius)', opacity: 'var(--icon-opacity)' }}
      >
        <SiteIcon name={site.name} url={site.url} icon={site.icon} />
      </div>
    </a>
  );
}

function FolderTile({
  folder,
  editing,
  highlight,
}: {
  folder: FolderItem;
  editing: boolean;
  highlight: boolean;
}) {
  const big = folder.size === '2x2';
  const max = big ? 9 : 4;
  const shown = folder.children.slice(0, folder.children.length > max ? max - 1 : max);
  const rest = folder.children.length - shown.length;
  const open = () => useUI.getState().openFolder(folder.id);

  return (
    <div
      role="button"
      aria-label={folder.name}
      data-merge={highlight || undefined}
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      }}
      className="glass folder-tile group/folder size-full p-[12%] transition-[transform,background] duration-200 ease-out-expo hover:scale-[1.04]"
      style={{ borderRadius: big ? 'calc(var(--radius-px) * 1.25)' : 'var(--radius)' }}
    >
      <div
        className={cn(
          'grid size-full',
          big ? 'grid-cols-3 grid-rows-3 gap-[10%]' : 'grid-cols-2 grid-rows-2 gap-[14%]',
        )}
      >
        {shown.map((s) => (
          <div
            key={s.id}
            className="relative min-h-0 min-w-0"
            onClick={(e) => {
              if (!big || editing) return;
              e.stopPropagation();
              openUrl(s.url);
            }}
            title={big ? s.name : undefined}
          >
            <div
              className={cn('size-full', big && 'transition-transform hover:scale-110')}
              style={{ ['--radius' as string]: '26%' }}
            >
              <SiteIcon name={s.name} url={s.url} icon={s.icon} />
            </div>
          </div>
        ))}
        {rest > 0 && (
          <div className="flex items-center justify-center rounded-[26%] bg-white/20 text-[11px] font-semibold text-white/90">
            +{rest}
          </div>
        )}
      </div>
    </div>
  );
}

/** 点在这些元素上时，交给组件自己处理，不打开详情 */
const WIDGET_INTERACTIVE =
  'input, textarea, select, button, a, [contenteditable="true"], [data-no-open]';

function WidgetTile({ widget, editing }: { widget: WidgetItem; editing: boolean }) {
  const def = widgetDef(widget.kind);
  const style = useSettings((s) => widget.surface ?? s.widgetStyle);
  const skin = def.skins === false ? undefined : widget.skin;
  const { cols, rows } = parseSize(widget.size);
  const Comp = def.component;
  // 单击打开详情（iTab 的交互）；拖拽结束后的 click 已被拖拽引擎吞掉
  const openable = hasDetail(def) && !editing;
  const open = () => openWidget(widget.kind, widget.id);
  return (
    <div
      className={cn('wskin size-full', openable && 'cursor-pointer')}
      data-wstyle={skin ? 'glass' : style}
      data-skin={skin}
      data-surface={widget.surface}
      style={{ zoom: 'var(--widget-scale)', ...skinStyle(skin) }}
      role={openable ? 'button' : undefined}
      tabIndex={openable ? 0 : undefined}
      aria-label={openable ? widget.name || def.name : undefined}
      onClick={(e) => {
        if (!openable || (e.target as HTMLElement).closest(WIDGET_INTERACTIVE)) return;
        open();
      }}
      onKeyDown={(e) => {
        if (openable && e.key === 'Enter' && e.target === e.currentTarget) open();
      }}
    >
      <ErrorBoundary
        fallback={(error, reset) => (
          <div
            className="wcard flex size-full flex-col items-center justify-center gap-2 p-3 text-center"
            style={{ borderRadius: 'var(--wradius, 22px)' }}
          >
            <span className="text-[12px] opacity-70">
              {t('desk.widgetFailed', { name: def.name })}
            </span>
            <button
              className="rounded-full bg-black/10 px-3 py-1 text-[12px] font-medium hover:bg-black/15"
              onClick={() => retry(error, reset)}
            >
              {t('common.retry')}
            </button>
          </div>
        )}
      >
        <Suspense fallback={<div className="wcard size-full animate-pulse" />}>
          <Comp id={widget.id} size={widget.size} cols={cols} rows={rows} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}

function AddTile({
  containerId,
  cell,
  dragging,
}: {
  containerId: string;
  cell?: Cell;
  dragging: boolean;
}) {
  const showLabels = useSettings((s) => s.showLabels);
  return (
    <motion.div
      layout="position"
      transition={LAYOUT_SPRING}
      className={cn('tile touch-none', dragging && 'opacity-40')}
      style={cell ? { gridColumn: cell.col + 1, gridRow: cell.row + 1 } : undefined}
      onPointerDown={(e) => beginPointer(e, 'add:' + containerId, e.currentTarget, containerId)}
    >
      <button
        onClick={(e) => openAddMenu(e.currentTarget)}
        aria-haspopup="menu"
        className="tile-box glass add-tile flex items-center justify-center text-white/90 transition-[transform,background] duration-200 hover:scale-[1.05] hover:text-white active:scale-95"
        style={{ borderRadius: 'var(--radius)' }}
        aria-label={t('desk.add')}
      >
        <Plus size={26} strokeWidth={1.8} />
      </button>
      {showLabels && <div className="tile-label text-on-wall opacity-80">{t('desk.add')}</div>}
    </motion.div>
  );
}

/** 桌面「＋」可直接打开添加面板的任一页签。 */
function openAddMenu(el: HTMLElement) {
  // 以整个格子（含下方文字）定位，菜单不压住「添加」二字
  const r = (el.parentElement ?? el).getBoundingClientRect();
  const ui = useUI.getState();
  ui.openMenu(r.left, r.bottom + 8, [
    {
      label: t('menu.addSite'),
      icon: <PencilRuler size={16} />,
      onSelect: () => ui.openModal({ type: 'site' }),
    },
    {
      label: t('widgets.nav.library'),
      icon: <Globe size={16} />,
      onSelect: () => ui.openModal({ type: 'site', tab: 'library' }),
    },
    {
      label: t('menu.addWidget'),
      icon: <LayoutGrid size={16} />,
      onSelect: () => ui.openModal({ type: 'widgets' }),
    },
    {
      label: t('batch.title'),
      icon: <ListPlus size={16} />,
      onSelect: () => ui.openModal({ type: 'site', tab: 'batch' }),
    },
  ]);
}

/** 当前分组 */
export function useActiveGroup() {
  return useDesktop((s) => s.groups.find((g) => g.id === s.activeGroupId) ?? s.groups[0]!);
}
