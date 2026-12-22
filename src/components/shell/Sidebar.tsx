import { useEffect, useRef, useState } from 'react';
import { m as motion } from 'motion/react';
import {
  BookOpen,
  CalendarCheck,
  PanelsTopLeft,
  ArrowDown,
  ArrowUp,
  Check,
  Folder,
  Pencil,
  Plus,
  Settings,
  Trash2,
} from 'lucide-react';
import { ymd } from '@/lib/date';
import { useNow } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { useData } from '@/store/data';
import { openReading } from '@/store/reading';
import { useDesktop } from '@/store/desktop';
import { useSettings } from '@/store/settings';
import type { Group } from '@/store/types';
import { useUI } from '@/store/ui';
import { GROUP_ICON_MAP } from './groupIcons';
import { t } from '@/i18n';

export function GroupIcon({
  name,
  size = 20,
  className,
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  const Icon = GROUP_ICON_MAP[name] ?? Folder;
  return <Icon size={size} className={className} strokeWidth={1.8} />;
}

export function Sidebar() {
  const groups = useDesktop((s) => s.groups);
  const activeId = useDesktop((s) => s.activeGroupId);
  const autoHide = useSettings((s) => s.sidebarAutoHide);
  const side = useSettings((s) => s.sidebarSide);
  const dragging = useUI((s) => !!s.dragId);
  const [peek, setPeek] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  // 自动隐藏：鼠标靠近屏幕边缘时滑出
  useEffect(() => {
    if (!autoHide) return;
    const onMove = (e: MouseEvent) => {
      const near = side === 'left' ? e.clientX < 10 : e.clientX > window.innerWidth - 10;
      if (near) setPeek(true);
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, [autoHide, side]);

  const hidden = autoHide && !peek && !dragging;

  return (
    <motion.aside
      initial={false}
      animate={{ x: hidden ? (side === 'left' ? -90 : 90) : 0, opacity: hidden ? 0 : 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 38 }}
      onMouseLeave={() => setPeek(false)}
      className={cn(
        'fixed inset-y-0 z-20 flex w-[72px] flex-col items-center py-4',
        side === 'left' ? 'left-0' : 'right-0',
      )}
    >
      <div className="glass desktop-rail flex h-full w-[60px] flex-col items-center gap-1 rounded-[23px] py-3">
        <div
          className="mb-2 flex size-9 shrink-0 items-center justify-center"
          title={t('app.name')}
        >
          <img
            src={import.meta.env.BASE_URL + 'icon.svg'}
            alt=""
            className="size-8 drop-shadow"
            draggable={false}
          />
        </div>
        <nav
          ref={navRef}
          className="scroll-none relative flex w-full flex-1 flex-col items-center gap-1 overflow-y-auto px-1.5"
        >
          <ActivePill navRef={navRef} activeId={activeId} deps={groups} />
          {groups.map((g) => (
            <GroupButton key={g.id} group={g} active={g.id === activeId} />
          ))}
          <button
            onClick={() => useUI.getState().openModal({ type: 'group' })}
            className="mt-1 flex size-10 shrink-0 items-center justify-center rounded-[14px] text-white/60 transition-colors hover:bg-white/12 hover:text-white"
            title={t('desk.newGroup')}
            aria-label={t('desk.newGroup')}
          >
            <Plus size={19} />
          </button>
        </nav>
        <div className="my-1 h-px w-7 shrink-0 bg-white/20" aria-hidden />
        <TodayButton />
        <button
          onClick={() => useUI.getState().openModal({ type: 'projects' })}
          className="flex w-12 shrink-0 flex-col items-center gap-1 rounded-xl py-2 text-white/85 hover:bg-white/15"
          title={t('project.title')}
          aria-label={t('project.title')}
        >
          <PanelsTopLeft size={19} />
          <span className="text-[11px]">{t('project.short')}</span>
        </button>
        <ReadingButton />
        <EditButton />
        <button
          onClick={() => useUI.getState().openModal({ type: 'settings' })}
          className="group flex size-10 shrink-0 items-center justify-center rounded-[14px] text-white/80 transition-colors hover:bg-white/12 hover:text-white"
          title={t('desk.settingsHint')}
          aria-label={t('desk.settings')}
        >
          <Settings
            className="transition-transform duration-300 motion-safe:group-hover:rotate-45"
            size={20}
            strokeWidth={1.8}
          />
        </button>
      </div>
    </motion.aside>
  );
}

function TodayButton() {
  const today = ymd(useNow(60_000));
  const due = useData((s) => s.todos.some((x) => !x.done && x.due && x.due <= today));
  return (
    <button
      onClick={() => useUI.getState().openModal({ type: 'today' })}
      aria-label={t('today.title')}
      title={t('today.title')}
      className="relative flex w-12 shrink-0 flex-col items-center gap-1 rounded-xl py-2 text-white/85 hover:bg-white/15"
    >
      <CalendarCheck size={19} />
      {due && (
        <span
          aria-label={t('today.due')}
          className="absolute right-2 top-1.5 size-1.5 rounded-full bg-amber-300"
        />
      )}
      <span className="text-[11px]">{t('today.title')}</span>
    </button>
  );
}

function ReadingButton() {
  const unread = useData((s) => s.reading.some((item) => !item.read));
  return (
    <button
      onClick={openReading}
      aria-label={t('reading.title')}
      title={t('reading.title')}
      className="relative flex w-12 shrink-0 flex-col items-center gap-1 rounded-xl py-2 text-white/85 hover:bg-white/15"
    >
      <BookOpen size={19} />
      {unread && (
        <span
          aria-label={t('reading.unread')}
          className="absolute right-2 top-1.5 size-1.5 rounded-full bg-emerald-300"
        />
      )}
      <span className="text-[11px] leading-tight">{t('reading.title')}</span>
    </button>
  );
}

/** 进入 / 退出编辑：之前只能右键或 Alt+E，新用户找不到 */
function EditButton() {
  const editing = useUI((s) => s.editing);
  return (
    <button
      onClick={() => useUI.getState().setEditing(!editing)}
      aria-pressed={editing}
      data-tour="edit"
      className={cn(
        'mb-1 flex size-10 items-center justify-center rounded-[14px] transition-colors',
        editing ? 'bg-white text-[#1c1c1e]' : 'text-white/75 hover:bg-white/12 hover:text-white',
      )}
      title={t(editing ? 'menu.doneEditing' : 'desk.editHint')}
      aria-label={t(editing ? 'menu.doneEditing' : 'menu.editHome')}
    >
      {editing ? <Check size={19} strokeWidth={2.2} /> : <Pencil size={18} strokeWidth={1.8} />}
    </button>
  );
}

function GroupButton({ group, active }: { group: Group; active: boolean }) {
  const dragging = useUI((s) => !!s.dragId);
  return (
    <button
      data-drop-group={group.id}
      aria-current={active ? 'page' : undefined}
      onClick={() => useDesktop.getState().setActiveGroup(group.id)}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const st = useDesktop.getState();
        const i = st.groups.findIndex((g) => g.id === group.id);
        useUI.getState().openMenu(e.clientX, e.clientY, [
          {
            label: t('menu.editGroup'),
            icon: <Pencil size={15} />,
            onSelect: () => useUI.getState().openModal({ type: 'group', groupId: group.id }),
          },
          {
            label: t('menu.moveUp'),
            icon: <ArrowUp size={15} />,
            disabled: i === 0,
            onSelect: () => st.moveGroup(group.id, -1),
          },
          {
            label: t('menu.moveDown'),
            icon: <ArrowDown size={15} />,
            disabled: i === st.groups.length - 1,
            onSelect: () => st.moveGroup(group.id, 1),
          },
          { type: 'separator' },
          {
            label: t('menu.deleteGroup'),
            icon: <Trash2 size={15} />,
            danger: true,
            disabled: st.groups.length <= 1,
            onSelect: () => {
              st.removeGroup(group.id);
              useUI.getState().toast(t('menu.groupDeleted', { name: group.name }), {
                label: t('common.undo'),
                run: () => useDesktop.getState().undo(),
              });
            },
          },
        ]);
      }}
      className={cn(
        'group relative flex w-full shrink-0 flex-col items-center gap-0.5 rounded-[14px] py-2 text-white/80 transition-colors hover:text-white',
        !active && (dragging ? 'hover:bg-white/20' : 'hover:bg-white/10'),
      )}
      title={group.name}
    >
      <GroupIcon
        name={group.icon}
        className={cn(
          'relative transition-transform group-active:scale-90',
          active && 'text-white',
        )}
      />
      <span
        className={cn(
          'relative max-w-full truncate px-0.5 text-[11px] leading-tight',
          active && 'font-medium text-white',
        )}
      >
        {group.name}
      </span>
    </button>
  );
}

/**
 * 当前分组的高亮块：单个元素用 CSS transform 过渡滑动（合成线程），
 * 不用 layoutId —— 后者每帧在主线程上测量和写样式。
 */
function ActivePill({
  navRef,
  activeId,
  deps,
}: {
  navRef: React.RefObject<HTMLElement | null>;
  activeId: string;
  deps: unknown;
}) {
  const [box, setBox] = useState<{ y: number; h: number } | null>(null);
  const animate = useRef(false);
  useEffect(() => {
    const el = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!el) return;
    const measure = () => setBox({ y: el.offsetTop, h: el.offsetHeight });
    // 观察开始时会在布局后回调一次，不必在切换分组的瞬间强制布局
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    // 首次定位不做动画，之后的切换才滑动
    const raf = requestAnimationFrame(() => (animate.current = true));
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [navRef, activeId, deps]);
  if (!box) return null;
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-x-1.5 top-0 rounded-[14px] bg-white/20 shadow-[inset_0_1px_1px_rgb(255_255_255/0.22),0_3px_10px_rgb(0_0_0/0.08)]"
      style={{
        height: box.h,
        transform: `translate3d(0, ${box.y}px, 0)`,
        transition: animate.current ? 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
        willChange: 'transform',
      }}
    />
  );
}
