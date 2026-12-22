import { lazy, Suspense } from 'react';
import { AnimatePresence } from 'motion/react';
import { ErrorBoundary, isChunkError } from '@/components/ui/ErrorBoundary';
import { useUI } from '@/store/ui';
// 命令面板需要「按下即可打字」，不能等异步加载，所以直接打进主包（体积很小）
import { CommandPalette } from './CommandPalette';
import { t } from '@/i18n';

// 弹窗按需加载：首屏只加载桌面本身
const SiteEditor = lazy(() => import('./SiteEditor').then((m) => ({ default: m.SiteEditor })));
const AddPanel = lazy(() => import('./AddPanel'));
const SettingsModal = lazy(() => import('./Settings').then((m) => ({ default: m.SettingsModal })));
const CalendarModal = lazy(() =>
  import('./CalendarModal').then((m) => ({ default: m.CalendarModal })),
);
const GroupEditor = lazy(() => import('./SmallModals').then((m) => ({ default: m.GroupEditor })));
const CityPicker = lazy(() => import('./CityPicker'));
const CountdownManager = lazy(() =>
  import('./SmallModals').then((m) => ({ default: m.CountdownManager })),
);

const WidgetStyleModal = lazy(() => import('./WidgetStyleModal'));
const Today = lazy(() => import('./Today'));
const Calendars = lazy(() => import('./Calendars'));
const Projects = lazy(() => import('./Projects'));
const RecentlyClosed = lazy(() => import('./RecentlyClosed'));
const WidgetPanel = lazy(() => import('./WidgetPanel').then((m) => ({ default: m.WidgetPanel })));
const ImportBookmarks = lazy(() =>
  import('./ImportBookmarks').then((m) => ({ default: m.ImportBookmarks })),
);
const MigrateImport = lazy(() =>
  import('./MigrateImport').then((m) => ({ default: m.MigrateImport })),
);

export function ModalHost() {
  // 退出动画还没结束就再次打开同一张卡片时，重新初始化表单，避免沿用上次的草稿。
  const seq = useUI((s) => s.modalSeq);
  const modal = useUI((s) => s.modal);
  return (
    // 弹窗出错：关掉它并提示，桌面不受影响；下次打开时自动恢复
    <ErrorBoundary
      resetKey={modal}
      fallback={() => null}
      onError={(e) => {
        const ui = useUI.getState();
        ui.closeModal();
        if (isChunkError(e))
          ui.toast(t('error.updated'), {
            label: t('common.refresh'),
            run: () => location.reload(),
          });
        else ui.toast(t('error.openFailed'));
      }}
    >
      <Suspense fallback={null}>
        <AnimatePresence>
          {modal?.type === 'site' && modal.siteId && (
            <SiteEditor key={modal.siteId} siteId={modal.siteId} />
          )}
          {(modal?.type === 'widgets' || (modal?.type === 'site' && !modal.siteId)) && (
            <AddPanel
              key="add"
              initial={modal.type === 'widgets' ? 'widgets' : (modal.tab ?? 'custom')}
              containerId={modal.containerId}
            />
          )}
          {modal?.type === 'settings' && <SettingsModal key="settings" tab={modal.tab} />}
          {modal?.type === 'calendar' && (
            <CalendarModal
              key={'calendar-' + seq}
              almanac={modal.almanac}
              date={modal.date}
              cardId={modal.cardId}
            />
          )}
          {modal?.type === 'group' && <GroupEditor key="group" groupId={modal.groupId} />}
          {modal?.type === 'city' && <CityPicker key="city" />}
          {modal?.type === 'palette' && <CommandPalette key="palette" query={modal.query} />}
          {modal?.type === 'projects' && <Projects key="projects" projectId={modal.projectId} />}
          {modal?.type === 'today' && <Today key="today" />}
          {modal?.type === 'calendars' && <Calendars key="calendars" />}
          {modal?.type === 'import' && <ImportBookmarks key="import" />}
          {modal?.type === 'closed' && <RecentlyClosed key="closed" />}
          {modal?.type === 'widgetStyle' && (
            <WidgetStyleModal key={'style-' + modal.id} id={modal.id} />
          )}
          {modal?.type === 'migrate' && <MigrateImport key="migrate" />}
          {modal?.type === 'widget' && (
            <WidgetPanel
              key={`widget-${modal.id}`}
              kind={modal.kind}
              id={modal.id}
              choosingCity={modal.choosingCity}
            />
          )}
          {modal?.type === 'countdowns' && (
            <CountdownManager
              key={'countdown-' + seq}
              id={modal.id}
              fromCalendar={modal.fromCalendar}
              eventId={modal.eventId}
            />
          )}
        </AnimatePresence>
      </Suspense>
    </ErrorBoundary>
  );
}

/** 预加载常用弹窗，让第一次打开也是瞬开 */
export function preloadModals() {
  void import('./SiteEditor');
  void import('./Settings');
  void import('./AddPanel');
}
