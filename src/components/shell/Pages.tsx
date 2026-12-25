/**
 * 分组页面容器。
 *
 * 性能要点（切换分组要丝滑）：
 *  - 页面常驻：首屏空闲时逐个预挂载所有分组，切换时不再创建 DOM、不再加载组件；
 *  - 切换动画是纯 CSS transition（transform + opacity），由合成线程执行，
 *    即使主线程繁忙也不掉帧；样式见 index.css 的 .page；
 *  - 非当前页 visibility:hidden + inert：不参与命中测试、不可聚焦，组件可据此暂停动画。
 */
import { memo, useEffect, useRef, useState } from 'react';
import { m as motion } from 'motion/react';
import { useDesktop } from '@/store/desktop';
import { useSettings } from '@/store/settings';
import type { Group } from '@/store/types';
import { useUI } from '@/store/ui';
import { isFree } from '@/lib/freeGrid';
import { isDragging } from './drag';
import { Grid } from './Grid';
import { PageActiveContext } from './pageActive';
import { t } from '@/i18n';

export function Pages() {
  const groups = useDesktop((s) => s.groups);
  const activeId = useDesktop(
    (s) => s.groups.find((g) => g.id === s.activeGroupId)?.id ?? s.groups[0]!.id,
  );
  const wheelSwitch = useSettings((s) => s.wheelSwitch);
  const activeIndex = groups.findIndex((g) => g.id === activeId);
  const [mounted, setMounted] = useState<Set<string>>(() => new Set([activeId]));

  // 当前分组必须挂载
  if (!mounted.has(activeId)) setMounted(new Set(mounted).add(activeId));

  // 空闲时逐个预挂载其余分组，避免一次性长任务
  useEffect(() => {
    const pending = groups.map((g) => g.id).filter((id) => !mounted.has(id));
    if (!pending.length) return;
    const idle = window.requestIdleCallback ?? ((fn: () => void) => setTimeout(fn, 200));
    const cancel = window.cancelIdleCallback ?? clearTimeout;
    const handle = idle(() => setMounted((m) => new Set(m).add(pending[0]!)), { timeout: 1500 });
    return () => cancel(handle as number);
  }, [groups, mounted]);

  const wheel = useRef({
    acc: 0,
    lockUntil: 0,
    timer: 0 as unknown as ReturnType<typeof setTimeout>,
  });

  const onWheel = (e: React.WheelEvent) => {
    if (!wheelSwitch || isDragging()) return;
    const ui = useUI.getState();
    if (ui.modal || ui.folderId || ui.menu) return;
    if ((e.target as Element).closest('select')) return;
    // 组件内部可滚动区域优先
    const inner = (e.target as HTMLElement).closest<HTMLElement>('[data-scroll]');
    if (inner && inner.scrollHeight > inner.clientHeight) return;
    const el = document.querySelector<HTMLElement>(`[data-drop-area="${activeId}"]`);
    if (el) {
      const atTop = el.scrollTop <= 0;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
      if ((e.deltaY > 0 && !atBottom) || (e.deltaY < 0 && !atTop)) return;
    }
    const now = performance.now();
    if (now < wheel.current.lockUntil) return;
    wheel.current.acc += e.deltaY;
    clearTimeout(wheel.current.timer);
    wheel.current.timer = setTimeout(() => (wheel.current.acc = 0), 180);
    if (Math.abs(wheel.current.acc) > 50) {
      const st = useDesktop.getState();
      const next = st.groups[activeIndex + (wheel.current.acc > 0 ? 1 : -1)];
      wheel.current.acc = 0;
      wheel.current.lockUntil = now + 520;
      if (next) st.setActiveGroup(next.id);
    }
  };

  return (
    <motion.div
      className="relative mt-4 min-h-0 w-full flex-1"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 30, transition: { duration: 0.18 } }}
      transition={{ type: 'spring', stiffness: 300, damping: 34 }}
      onWheel={onWheel}
    >
      {groups.map((g, i) =>
        mounted.has(g.id) ? (
          <Page
            key={g.id}
            group={g}
            active={g.id === activeId}
            offset={Math.sign(i - activeIndex)}
          />
        ) : null,
      )}
    </motion.div>
  );
}

const Page = memo(function Page({
  group,
  active,
  offset,
}: {
  group: Group;
  active: boolean;
  offset: number;
}) {
  const maxCols = useSettings((s) => s.maxCols);
  const showAdd = useSettings((s) => s.showAddTile);
  return (
    <div
      data-drop-area={group.id}
      data-page={active ? 'active' : offset < 0 ? 'before' : 'after'}
      inert={!active}
      aria-hidden={!active}
      className="page scroll-none absolute inset-0 overflow-y-auto pb-32 pt-2"
    >
      <PageActiveContext.Provider value={active}>
        <Grid
          addIndex={group.addIndex}
          addCell={group.addCell}
          free={isFree(group)}
          positions={group.positions}
          compact={group.compact}
          items={group.items}
          containerId={group.id}
          cols={maxCols}
          showAdd={showAdd}
        />
      </PageActiveContext.Provider>
      {group.items.length === 0 && (
        <div className="text-on-wall mt-6 text-center text-[13px] text-white/75">
          {t('desk.emptyGroup')}
        </div>
      )}
    </div>
  );
});
