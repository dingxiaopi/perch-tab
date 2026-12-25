import { useSettings } from '@/store/settings';
/**
 * 编辑模式底栏 + 框选。
 *  - 未选中：添加网站 / 添加组件 / 完成
 *  - 已选中：已选 N 项 / 全选 / 移动到… / 删除 / 取消
 *  - 在桌面空白处按住拖动即可框选（按住 Shift/⌘ 追加选择）
 */
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, m as motion } from 'motion/react';
import { cellsPatch, currentCells, isFree, moveSelection } from '@/lib/freeGrid';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ArrowRightLeft,
  Check,
  CheckCheck,
  LayoutGrid,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { activeGroup, useDesktop } from '@/store/desktop';
import { useUI } from '@/store/ui';
import { GroupIcon } from './Sidebar';
import { t } from '@/i18n';

const pill = 'flex h-9 items-center gap-1.5 rounded-full px-4 transition-colors hover:bg-hover';

export function EditBar() {
  const editing = useUI((s) => s.editing);
  const count = useUI((s) => s.selected.length);
  const marquee = useUI((s) => s.marquee);
  const selecting = editing && (count > 0 || marquee);

  // 进入选择状态后，所有图标都显示选择圆圈
  useEffect(() => {
    document.documentElement.toggleAttribute('data-selecting', selecting);
  }, [selecting]);

  return (
    <>
      <AnimatePresence>
        {editing && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="panel fixed bottom-6 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 max-w-[calc(100vw-24px)] overflow-x-auto scroll-none whitespace-nowrap rounded-full p-1.5 text-[13.5px]"
          >
            <AnimatePresence mode="wait" initial={false}>
              {selecting ? (
                <SelectionActions key="sel" count={count} />
              ) : (
                <motion.div
                  key="default"
                  className="flex items-center gap-1"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.12 }}
                >
                  <button
                    onClick={() => useUI.getState().openModal({ type: 'site' })}
                    className={pill}
                  >
                    <Plus size={16} /> {t('edit.addSite')}
                  </button>
                  <button
                    onClick={() => useUI.getState().openModal({ type: 'widgets' })}
                    className={pill}
                  >
                    <LayoutGrid size={15} /> {t('edit.addWidget')}
                  </button>
                  <span className="hidden px-2 text-[12px] text-faint lg:inline">
                    {t('edit.multiHint')}
                  </span>
                  <div className="mx-1 h-5 w-px bg-line" />
                  <button
                    onClick={() => useUI.getState().setEditing(false)}
                    className="flex h-9 items-center gap-1.5 rounded-full bg-accent px-4 font-medium text-white transition-[filter] hover:brightness-110"
                  >
                    <Check size={16} /> {t('edit.done')}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
      {editing && <Marquee />}
    </>
  );
}

function SelectionActions({ count }: { count: number }) {
  const free = useDesktop((s) => isFree(activeGroup(s)));
  const moveBtn = useRef<HTMLButtonElement>(null);

  const ids = () => useUI.getState().selected;
  const done = () => useUI.getState().setSelected([]);

  const selectAll = () => {
    const g = activeGroup(useDesktop.getState());
    useUI.getState().setSelected(g.items.map((i) => i.id));
  };

  const remove = () => {
    const n = useDesktop.getState().removeItems(ids());
    done();
    useUI.getState().toast(t('common.deletedCount', { n }), {
      label: t('common.undo'),
      run: () => useDesktop.getState().undo(),
    });
  };

  const openMove = () => {
    const desk = useDesktop.getState();
    const r = moveBtn.current!.getBoundingClientRect();
    const targets = desk.groups.filter((g) => g.id !== desk.activeGroupId);
    useUI.getState().openMenu(r.left, r.top - 8, [
      { type: 'label', label: t('edit.moveCountTo', { n: count }) },
      ...targets.map((g) => ({
        label: g.name,
        icon: <GroupIcon name={g.icon} size={15} />,
        onSelect: () => {
          const n = useDesktop.getState().moveItemsToGroup(ids(), g.id);
          done();
          useUI.getState().toast(t('edit.movedCount', { n, group: g.name }), {
            label: t('common.undo'),
            run: () => useDesktop.getState().undo(),
          });
        },
      })),
    ]);
  };

  return (
    <motion.div
      className="flex items-center gap-1"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.12 }}
    >
      <span className="flex h-9 items-center gap-2 pl-3 pr-2 font-medium text-fg">
        <span className="flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-accent px-1.5 text-[12px] tabular-nums text-white">
          {count}
        </span>
        {t('edit.selected')}
      </span>
      {free && count > 0 && (
        <div
          className="flex gap-0.5 border-x border-line px-1"
          role="group"
          aria-label={t('edit.nudge')}
        >
          {directions.map(({ key, label, Icon }) => (
            <button
              key={key}
              aria-label={t(label)}
              title={t(label) + ' · ' + t('edit.nudge')}
              className="grid size-8 place-items-center rounded-full hover:bg-hover hover:text-accent"
              onClick={() => nudgeSelection(key)}
            >
              <Icon size={16} />
            </button>
          ))}
        </div>
      )}
      <button onClick={selectAll} className={pill}>
        <CheckCheck size={16} /> {t('edit.selectAll')}
      </button>
      <button ref={moveBtn} onClick={openMove} className={pill}>
        <ArrowRightLeft size={15} /> {t('edit.moveTo')}
      </button>
      <button onClick={remove} className={cn(pill, 'text-[#ff453a] hover:bg-[#ff453a]/10')}>
        <Trash2 size={15} /> {t('common.delete')}
      </button>
      <div className="mx-1 h-5 w-px bg-line" />
      <button onClick={done} className={pill} aria-label={t('desk.deselect')}>
        <X size={16} /> {t('common.cancel')}
      </button>
    </motion.div>
  );
}

/** 框选：在空白处按下并拖动，选中与选框相交的图标（只作用于当前分组顶层条目） */
function Marquee() {
  const [rect, setRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const el = e.target as HTMLElement;
      if (
        el.closest(
          '[data-tile-id], aside, button, a, input, textarea, [role=dialog], .panel, [data-folder-panel]',
        )
      )
        return;
      const ui = useUI.getState();
      if (ui.modal || ui.folderId || ui.menu) return;
      const groupId = useDesktop.getState().activeGroupId;
      const tiles = [
        ...document.querySelectorAll<HTMLElement>(
          `[data-page=active] [data-tile-id][data-container="${groupId}"]`,
        ),
      ].map((el) => ({ id: el.dataset.tileId!, r: el.getBoundingClientRect() }));
      const additive = e.shiftKey || e.metaKey || e.ctrlKey;
      const base = additive ? ui.selected : [];
      const sx = e.clientX;
      const sy = e.clientY;
      let started = false;
      let raf = 0;

      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - sx;
        const dy = ev.clientY - sy;
        if (!started && Math.hypot(dx, dy) < 6) return;
        if (!started) {
          started = true;
          document.body.style.userSelect = 'none';
          useUI.getState().setMarquee(true);
        }
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          const x = Math.min(sx, ev.clientX);
          const y = Math.min(sy, ev.clientY);
          const w = Math.abs(dx);
          const h = Math.abs(dy);
          setRect({ x, y, w, h });
          const hit = tiles
            .filter(({ r }) => r.left < x + w && r.right > x && r.top < y + h && r.bottom > y)
            .map((x) => x.id);
          const next = [...new Set([...base, ...hit])];
          const cur = useUI.getState().selected;
          if (next.length !== cur.length || next.some((id, i) => cur[i] !== id))
            useUI.getState().setSelected(next);
        });
      };
      const onUp = () => {
        cancelAnimationFrame(raf);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        document.body.style.userSelect = '';
        setRect(null);
        if (started) useUI.getState().setMarquee(false);
        // 单击空白：清空选择
        if (!started && !additive) useUI.getState().setSelected([]);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, []);

  if (!rect) return null;
  return (
    <div
      className="pointer-events-none fixed z-40 rounded-[6px] border border-white/70 bg-white/15"
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
    />
  );
}

const directions = [
  { key: 'ArrowLeft', label: 'edit.left', Icon: ArrowLeft, dx: -1, dy: 0 },
  { key: 'ArrowUp', label: 'edit.up', Icon: ArrowUp, dx: 0, dy: -1 },
  { key: 'ArrowDown', label: 'edit.down', Icon: ArrowDown, dx: 0, dy: 1 },
  { key: 'ArrowRight', label: 'edit.right', Icon: ArrowRight, dx: 1, dy: 0 },
] as const;

export function nudgeSelection(key: string) {
  const d = directions.find((item) => item.key === key);
  const ui = useUI.getState();
  if (!d || !ui.selected.length || ui.dragId || ui.marquee || ui.standby) return false;
  const desk = useDesktop.getState();
  const group = activeGroup(desk);
  if (!isFree(group)) return false;
  const grid = document.querySelector<HTMLElement>('[data-page=active] [data-free-cols]');
  const columns = Number(grid?.dataset.freeCols);
  if (!columns) return false;
  const { maxCols, showAddTile } = useSettings.getState();
  const positions = moveSelection(
    group.items,
    columns,
    currentCells(group, columns, maxCols, showAddTile),
    ui.selected,
    d.dx,
    d.dy,
  );
  if (!positions) ui.toast(t('edit.edge'));
  else {
    desk.checkpoint();
    desk.updateGroup(group.id, cellsPatch(positions, columns < maxCols));
    requestAnimationFrame(() =>
      grid
        ?.querySelector('.tile-selected')
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest' }),
    );
  }
  return true;
}
