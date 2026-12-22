/** 跨组件复用的动作与右键菜单构建器。 */
import {
  ArrowRightLeft,
  AppWindow,
  WandSparkles,
  Undo2,
  BookMarked,
  Bookmark,
  Command,
  Copy,
  ExternalLink,
  FolderInput,
  FolderOpen,
  FolderX,
  History,
  ImagePlus,
  LayoutGrid,
  Maximize2,
  MonitorPlay,
  Minimize2,
  Palette,
  PanelsTopLeft,
  Pencil,
  Plus,
  Settings,
  SquareDashed,
  Trash2,
} from 'lucide-react';
import { browserPage } from '@/data/sites';
import { projectLinks } from '@/lib/projects';
import { saveForLater } from '@/store/reading';
import { findItem } from '@/lib/layout';
import { isSafeUrl } from '@/lib/url';
import { useDesktop } from '@/store/desktop';
import { useSettings } from '@/store/settings';
import type { DesktopItem, FolderItem, SiteItem, TileSize, WidgetItem } from '@/store/types';
import { useUI, type MenuEntry } from '@/store/ui';
import { hasDetail, openWidget, widgetDef } from '@/widgets/registry';
import { t } from '@/i18n';
import { isExtension } from '@/lib/utils';
import { BUILTIN_ENGINES, buildSearchUrl, type SearchEngine } from '@/lib/search';

const ICON = 15;

export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export function openSearch(engine: SearchEngine, query: string, newTab?: boolean) {
  const text = query.trim();
  if (!text) return;
  if (isExtension && (engine.id === 'browser' || !BUILTIN_ENGINES.includes(engine))) {
    if (!chrome.search?.query) {
      useUI.getState().toast(t('search.failed'));
      return;
    }
    const inNew = newTab ?? useSettings.getState().searchNewTab;
    void chrome.search
      .query({ text, disposition: inNew ? 'NEW_TAB' : 'CURRENT_TAB' })
      .catch(() => useUI.getState().toast(t('search.failed')));
    return;
  }
  openUrl(buildSearchUrl(engine, text), newTab);
}

async function copyLink(url: string) {
  try {
    await navigator.clipboard.writeText(url);
    useUI.getState().toast(t('menu.linkCopied'));
  } catch {
    useUI.getState().toast(t('menu.copyFailed'));
  }
}

export function openUrl(url: string, newTab?: boolean) {
  if (!isSafeUrl(url)) return;
  const inNew = newTab ?? useSettings.getState().openInNewTab;
  const page = browserPage(url);
  if (page) {
    const manual = () =>
      useUI.getState().toast(t('browser.address', { url: page.url }), {
        label: t('browser.copy'),
        run: () => copyLink(page.url),
      });
    if (!isExtension || !chrome.tabs) return manual();
    const target = { url: page.url };
    void (inNew ? chrome.tabs.create(target) : chrome.tabs.update(target)).catch(manual);
    return;
  }
  if (inNew) window.open(url, '_blank', 'noopener');
  else window.location.href = url;
}

/** 切换极简模式：进入时提示怎么退出（双击误触时用户常常不知道发生了什么） */
export function setMinimal(on: boolean) {
  useSettings.getState().set('minimal', on);
  if (on)
    useUI.getState().toast(t('minimal.entered'), {
      label: t('minimal.exit'),
      run: () => useSettings.getState().set('minimal', false),
    });
}

export function deleteItem(id: string) {
  const desk = useDesktop.getState();
  const removed = desk.removeItem(id);
  if (!removed) return;
  const name =
    removed.type === 'widget' ? removed.name || widgetDef(removed.kind).name : removed.name;
  useUI.getState().toast(t('common.deleted', { name }), {
    label: t('common.undo'),
    run: () => useDesktop.getState().undo(),
  });
}

function moveToEntries(item: DesktopItem): MenuEntry[] {
  const desk = useDesktop.getState();
  const others = desk.groups.filter((g) => g.id !== desk.activeGroupId);
  if (!others.length) return [];
  return [
    {
      type: 'submenu',
      label: t('menu.groups'),
      icon: <FolderInput size={ICON} />,
      entries: others.map<MenuEntry>((g) => ({
        label: g.name,
        icon: <FolderInput size={ICON} />,
        onSelect: () => {
          const st = useDesktop.getState();
          st.checkpoint();
          st.moveItem(item.id, g.id, g.items.length);
          useUI.getState().toast(t('menu.movedTo', { group: g.name }), {
            label: t('common.undo'),
            run: () => useDesktop.getState().undo(),
          });
        },
      })),
    },
  ];
}

export function siteMenu(site: SiteItem, inFolder: boolean): MenuEntry[] {
  const link = projectLinks([{ title: site.name, url: site.url }])[0];
  return [
    {
      label: t('common.open'),
      icon: <AppWindow size={ICON} />,
      onSelect: () => openUrl(site.url, false),
    },
    {
      label: t('menu.openNewTab'),
      icon: <ExternalLink size={ICON} />,
      onSelect: () => openUrl(site.url, true),
    },
    { type: 'separator' },
    {
      label: t('common.edit'),
      icon: <Pencil size={ICON} />,
      onSelect: () => useUI.getState().openModal({ type: 'site', siteId: site.id }),
    },
    {
      label: t('menu.copyLink'),
      icon: <Copy size={ICON} />,
      onSelect: () => copyLink(site.url),
    },
    ...(link
      ? [
          {
            label: t('reading.save'),
            icon: <Bookmark size={ICON} />,
            onSelect: () => saveForLater([link]),
          },
        ]
      : []),
    ...(inFolder
      ? [
          {
            label: t('menu.moveOutOfFolder'),
            icon: <FolderX size={ICON} />,
            onSelect: () => {
              const st = useDesktop.getState();
              st.checkpoint();
              st.moveItem(site.id, st.activeGroupId, Number.MAX_SAFE_INTEGER);
              const next = useDesktop.getState();
              next.replaceGroups(next.groups);
              if (!findItem(useDesktop.getState().groups, useUI.getState().folderId ?? ''))
                useUI.getState().openFolder(null);
            },
          } satisfies MenuEntry,
        ]
      : []),
    ...(inFolder ? [] : [{ type: 'separator' } as MenuEntry, ...moveToEntries(site)]),
    { type: 'separator' },
    {
      label: t('common.delete'),
      icon: <Trash2 size={ICON} />,
      danger: true,
      onSelect: () => deleteItem(site.id),
    },
  ];
}

export function folderMenu(folder: FolderItem): MenuEntry[] {
  return [
    {
      label: t('common.open'),
      icon: <FolderOpen size={ICON} />,
      onSelect: () => useUI.getState().openFolder(folder.id),
    },
    {
      type: 'sizes',
      label: t('common.size'),
      value: folder.size,
      options: ['1x1', '2x2'],
      onSelect: (size) =>
        useDesktop
          .getState()
          .updateItem<FolderItem>(folder.id, { size: size as FolderItem['size'] }),
    },
    { type: 'separator' },
    ...moveToEntries(folder),
    { type: 'separator' },
    {
      label: t('menu.dissolveFolder'),
      icon: <SquareDashed size={ICON} />,
      onSelect: () => dissolveFolder(folder.id),
    },
    {
      label: t('menu.deleteFolder'),
      icon: <Trash2 size={ICON} />,
      danger: true,
      onSelect: () => deleteItem(folder.id),
    },
  ];
}

export function dissolveFolder(folderId: string) {
  const st = useDesktop.getState();
  const folder = findItem(st.groups, folderId);
  if (!folder || folder.type !== 'folder') return;
  st.checkpoint();
  const groups = st.groups.map((g) => {
    const i = g.items.findIndex((x) => x.id === folderId);
    if (i < 0) return g;
    const items = g.items.slice();
    items.splice(i, 1, ...folder.children);
    return { ...g, items };
  });
  st.replaceGroups(groups);
  useUI.getState().openFolder(null);
}

export function widgetMenu(w: WidgetItem): MenuEntry[] {
  const def = widgetDef(w.kind);
  const extra = def.menu?.() ?? [];
  return [
    ...(hasDetail(def)
      ? [
          {
            label: t('menu.expand'),
            icon: <Maximize2 size={ICON} />,
            onSelect: () => openWidget(w.kind, w.id),
          } satisfies MenuEntry,
        ]
      : []),
    ...extra,
    {
      label: t('style.title'),
      icon: <Palette size={ICON} />,
      onSelect: () => useUI.getState().openModal({ type: 'widgetStyle', id: w.id }),
    },
    ...(def.sizes.length
      ? [
          {
            type: 'sizes',
            label: t('common.size'),
            value: w.size,
            options: def.sizes,
            onSelect: (size: TileSize) => {
              if (size === w.size) return;
              const desk = useDesktop.getState();
              desk.checkpoint();
              desk.updateItem<WidgetItem>(w.id, { size });
            },
          } satisfies MenuEntry,
        ]
      : []),
    { type: 'separator' },
    ...moveToEntries(w),
    { type: 'separator' },
    {
      label: t('menu.removeWidget'),
      icon: <Trash2 size={ICON} />,
      danger: true,
      onSelect: () => deleteItem(w.id),
    },
  ];
}

export function desktopMenu(): MenuEntry[] {
  const ui = useUI.getState();
  const settings = useSettings.getState();
  return [
    {
      label: t('menu.addSite'),
      icon: <Plus size={ICON} />,
      onSelect: () => ui.openModal({ type: 'site' }),
    },
    {
      label: t('menu.addWidget'),
      icon: <LayoutGrid size={ICON} />,
      onSelect: () => ui.openModal({ type: 'widgets' }),
    },
    {
      label: t('menu.importBookmarks'),
      icon: <BookMarked size={ICON} />,
      onSelect: () => ui.openModal({ type: 'import' }),
    },
    {
      label: t('menu.migrate'),
      icon: <ArrowRightLeft size={ICON} />,
      onSelect: () => ui.openModal({ type: 'migrate' }),
    },
    { type: 'separator' },
    {
      label: t('project.title'),
      icon: <PanelsTopLeft size={ICON} />,
      onSelect: () => ui.openModal({ type: 'projects' }),
    },
    ...(isExtension
      ? [
          {
            label: t('closed.title'),
            icon: <History size={ICON} />,
            onSelect: () => ui.openModal({ type: 'closed' }),
          } satisfies MenuEntry,
        ]
      : []),
    {
      label: t('menu.palette'),
      icon: <Command size={ICON} />,
      hint: isMac ? '⌘ K' : 'Ctrl K',
      onSelect: () => ui.openModal({ type: 'palette' }),
    },
    {
      label: t(ui.editing ? 'menu.doneEditing' : 'menu.editHome'),
      icon: <Pencil size={ICON} />,
      hint: 'Alt E',
      onSelect: () => ui.setEditing(!ui.editing),
    },
    ...(useDesktop.getState().undoStack.length
      ? [
          {
            label: t('menu.undoLayout'),
            hint: isMac ? '⌘ Z' : 'Ctrl Z',
            icon: <Undo2 size={ICON} />,
            onSelect: () => {
              if (useDesktop.getState().undo()) {
                ui.setSelected([]);
                ui.toast(t('common.undone'));
              }
            },
          },
        ]
      : []),
    {
      label: t(settings.minimal ? 'menu.exitMinimal' : 'menu.minimal'),
      icon: settings.minimal ? <Maximize2 size={ICON} /> : <Minimize2 size={ICON} />,
      hint: t('menu.doubleClick'),
      onSelect: () => setMinimal(!settings.minimal),
    },
    { type: 'separator' },
    {
      label: t('studio.title'),
      icon: <WandSparkles size={ICON} />,
      onSelect: () => ui.openModal({ type: 'settings', tab: 'studio' }),
    },
    {
      label: t('menu.changeWallpaper'),
      icon: <ImagePlus size={ICON} />,
      onSelect: () => ui.openModal({ type: 'settings', tab: 'wallpaper' }),
    },
    {
      label: t('menu.standby'),
      icon: <MonitorPlay size={ICON} />,
      onSelect: () => ui.setStandby(true),
    },
    {
      label: t('menu.settings'),
      icon: <Settings size={ICON} />,
      hint: 'Alt ,',
      onSelect: () => ui.openModal({ type: 'settings' }),
    },
  ];
}

export function itemMenu(item: DesktopItem, inFolder = false): MenuEntry[] {
  if (item.type === 'site') return siteMenu(item, inFolder);
  if (item.type === 'folder') return folderMenu(item);
  return widgetMenu(item);
}
