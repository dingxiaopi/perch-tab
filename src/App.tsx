import { SceneSchedule } from '@/components/shell/SceneSchedule';
import { ResumeProject } from '@/components/shell/ResumeProject';
import { useFocusClock } from '@/lib/focus';
import { dailySnapshot } from '@/lib/snapshots';
import { startReminders } from '@/store/reminders';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, m as motion } from 'motion/react';
import { ContextMenuHost } from '@/components/overlays/ContextMenu';
import { FolderHost } from '@/components/overlays/FolderView';
import { ModalHost, preloadModals } from '@/components/overlays/ModalHost';
import { Toasts } from '@/components/overlays/Toasts';
import { desktopMenu, setMinimal } from '@/components/shell/actions';
import { Clock } from '@/components/shell/Clock';
import { isDragging } from '@/components/shell/drag';
import { EditBar, nudgeSelection } from '@/components/shell/EditBar';
import { Pages } from '@/components/shell/Pages';
import { SearchBox, type SearchHandle } from '@/components/shell/SearchBox';
import { DropToAdd } from '@/components/shell/DropToAdd';
import { Onboarding } from '@/components/shell/Onboarding';
import { Sidebar } from '@/components/shell/Sidebar';
import { Standby } from '@/components/shell/Standby';
import { Wallpaper } from '@/components/shell/Wallpaper';
import { Maximize2 } from 'lucide-react';
import { cn, isExtension } from '@/lib/utils';
import { activeGroup, useDesktop } from '@/store/desktop';
import { useSettings } from '@/store/settings';
import { useUI } from '@/store/ui';
import { t } from '@/i18n';

export function App() {
  useThemeAndVars();
  useFocusClock();
  const searchRef = useRef<SearchHandle>(null);
  useGlobalKeys(searchRef);

  const side = useSettings((s) => s.sidebarSide);
  const editing = useUI((s) => s.editing);
  const minimal = useSettings((s) => s.minimal);
  const clockShow = useSettings((s) => s.clockShow);
  const searchShow = useSettings((s) => s.searchShow);

  useEffect(() => startReminders(), []);
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((fn: () => void) => setTimeout(fn, 600));
    idle(() => {
      preloadModals();
      void dailySnapshot();
      // 同步引擎只在插件版且用户开启时加载
      if (!isExtension) return;
      void import('@/store/cloud').then((m) => m.initCloudSync());
      void import('@/store/bridge').then((m) => m.startBridge());
    });
  }, []);

  return (
    <div className={cn('relative h-full', editing && 'editing')}>
      <SceneSchedule />
      <Wallpaper />
      <AnimatePresence>{!minimal && <Sidebar />}</AnimatePresence>

      <main
        className={cn(
          'relative flex h-full flex-col items-center px-[84px]',
          minimal ? 'max-md:px-4' : side === 'left' ? 'max-md:pr-4' : 'max-md:pl-4',
        )}
        onContextMenu={(e) => {
          if (isBlank(e.target)) {
            e.preventDefault();
            useUI.getState().openMenu(e.clientX, e.clientY, desktopMenu());
          }
        }}
        onDoubleClick={(e) => {
          const s = useSettings.getState();
          if (s.dblclickMinimal && isBlank(e.target)) setMinimal(!s.minimal);
        }}
      >
        <motion.header
          layout
          transition={{ type: 'spring', stiffness: 260, damping: 32 }}
          className="flex w-full shrink-0 flex-col items-center gap-[clamp(14px,6vh-30px,22px)]"
          style={{
            paddingTop: minimal
              ? 'max(12px, 50vh - 150px)'
              : clockShow && searchShow
                ? 'clamp(14px, min(5.5vh, 50vh - 348px), 72px)'
                : 'clamp(24px, 5.5vh, 72px)',
          }}
        >
          {clockShow && <Clock />}
          {searchShow && <SearchBox ref={searchRef} />}
        </motion.header>
        {!minimal && !editing && <ResumeProject />}

        <AnimatePresence>{!minimal && <Pages key="pages" />}</AnimatePresence>
        <Onboarding />
      </main>

      {minimal && <MinimalExit />}
      <DropToAdd />
      <EditBar />
      <FolderHost />
      <ModalHost />
      <ContextMenuHost />
      <Toasts />
      <Standby />
    </div>
  );
}

/** 右键/双击是否落在「桌面空白处」 */
function isBlank(target: EventTarget) {
  const el = target as HTMLElement;
  return !el.closest(
    '[data-tile-id], input, textarea, button, a, form, aside, [role=dialog], .panel',
  );
}

/** 主题与尺寸变量写到 <html>，拖拽幽灵（挂在 body 下）也能继承 */
function useThemeAndVars() {
  const theme = useSettings((s) => s.theme);
  const iconSize = useSettings((s) => s.iconSize);
  const radius = useSettings((s) => s.iconRadius);
  const gap = useSettings((s) => s.iconGap);
  const labels = useSettings((s) => s.showLabels);
  const opacity = useSettings((s) => s.iconOpacity);
  const [systemDark, setSystemDark] = useState(
    () => matchMedia('(prefers-color-scheme: dark)').matches,
  );

  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const fn = () => setSystemDark(mq.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);

  useEffect(() => {
    const dark = theme === 'dark' || (theme === 'auto' && systemDark);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [theme, systemDark]);

  useEffect(() => {
    const s = document.documentElement.style;
    const radiusPx = (iconSize * radius) / 100;
    s.setProperty('--icon', `${iconSize}px`);
    // 组件按 154px 小卡 / 342px 宽卡设计。紧凑网格等比缩放，避免卡内文字和控件被裁掉。
    const scale = Math.min((2 * iconSize + gap) / 154, (4 * iconSize + 3 * gap) / 342, 1.25);
    s.setProperty('--widget-scale', String(scale));
    s.setProperty('--gap', `${gap}px`);
    s.setProperty('--label-h', labels ? '22px' : '0px');
    s.setProperty('--radius', `${radius}%`);
    s.setProperty('--radius-px', `${radiusPx}px`);
    s.setProperty('--wradius', `${Math.min(30, Math.max(10, radiusPx * 1.25))}px`);
    s.setProperty('--icon-opacity', String(opacity / 100));
  }, [iconSize, radius, gap, labels, opacity]);
}

function useGlobalKeys(searchRef: React.RefObject<SearchHandle | null>) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const ui = useUI.getState();
      const el = document.activeElement as HTMLElement | null;
      const typing =
        !!el && (el.matches('input, textarea, select, option') || el.isContentEditable);
      const overlay = !!(ui.modal || ui.folderId || ui.menu);
      if (isDragging() || ui.standby) return;
      // ⌘K / Ctrl K：命令面板（输入中也可唤起，再按一次关闭）
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (ui.modal?.type === 'palette') ui.closeModal();
        else {
          (document.activeElement as HTMLElement | null)?.blur?.();
          ui.openModal({ type: 'palette' });
        }
        return;
      }
      if (typing) return;

      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !overlay) {
        e.preventDefault();
        if (useDesktop.getState().undo()) ui.toast(t('common.undone'));
        return;
      }
      if (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        const st = useDesktop.getState();
        const i = st.groups.findIndex((g) => g.id === st.activeGroupId);
        const next = st.groups[i + (e.key === 'ArrowDown' ? 1 : -1)];
        if (next) st.setActiveGroup(next.id);
        return;
      }
      if (e.altKey && e.code === 'KeyE') {
        e.preventDefault();
        ui.setEditing(!ui.editing);
        return;
      }
      if (e.altKey && e.code === 'Comma') {
        e.preventDefault();
        ui.openModal({ type: 'settings' });
        return;
      }
      if (ui.editing && !overlay) {
        if (!e.altKey && !e.metaKey && !e.ctrlKey && nudgeSelection(e.key)) {
          e.preventDefault();
          return;
        }
        if (e.key === 'Escape') {
          if (ui.selected.length) ui.setSelected([]);
          else ui.setEditing(false);
          return;
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
          e.preventDefault();
          ui.setSelected(activeGroup(useDesktop.getState()).items.map((i) => i.id));
          return;
        }
        if ((e.key === 'Delete' || e.key === 'Backspace') && ui.selected.length) {
          e.preventDefault();
          const n = useDesktop.getState().removeItems(ui.selected);
          ui.setSelected([]);
          ui.toast(t('common.deletedCount', { n }), {
            label: t('common.undo'),
            run: () => useDesktop.getState().undo(),
          });
          return;
        }
      }
      if (overlay || e.metaKey || e.ctrlKey || e.altKey) return;
      // Esc 退出极简模式（搜索框里的 Esc 由搜索框自己处理，不会走到这里）
      if (e.key === 'Escape' && useSettings.getState().minimal) {
        useSettings.getState().set('minimal', false);
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        ui.openModal({ type: 'palette', query: '' });
        return;
      }
      // 直接打字即搜索：把焦点交给搜索框，这个按键会自然落进去
      if (e.key.length === 1 && e.key !== ' ' && useSettings.getState().searchShow) {
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchRef]);
}

/** 极简模式下：移动鼠标时右下角浮现「退出」按钮，静止几秒后隐藏 */
function MinimalExit() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const show = () => {
      setVisible(true);
      clearTimeout(timer);
      timer = setTimeout(() => setVisible(false), 2500);
    };
    window.addEventListener('pointermove', show);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointermove', show);
    };
  }, []);
  return (
    <button
      onClick={() => useSettings.getState().set('minimal', false)}
      onFocus={() => setVisible(true)}
      className={cn(
        'glass fixed bottom-6 right-6 z-30 flex h-9 items-center gap-1.5 rounded-full bg-white/18 px-4 text-[13px] text-white transition-opacity duration-300 hover:bg-white/28',
        visible ? 'opacity-100' : 'pointer-events-none opacity-0',
      )}
    >
      <Maximize2 size={14} />
      {t('minimal.exit')} <span className="text-white/60">Esc</span>
    </button>
  );
}
