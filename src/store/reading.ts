import { t } from '@/i18n';
import { projectLinks, type ProjectLink } from '@/lib/projects';
import { useData } from './data';
import { useUI } from './ui';

export function openReading() {
  useUI.getState().openModal({ type: 'widget', kind: 'reading', id: 'reading' });
}

/** quiet：调用处自己显示结果（工具栏弹窗里没有清单可以打开） */
export function saveForLater(links: ProjectLink[], quiet = false) {
  const list = useData.getState().reading;
  const existing = new Set(list.map((x) => x.url));
  const savedAt = Date.now();
  const additions = projectLinks(links)
    .filter((x) => !existing.has(x.url))
    .map((x) => ({ ...x, read: false, savedAt }));
  if (additions.length) useData.setState({ reading: [...additions, ...list] });
  if (quiet) return additions.length;
  const ui = useUI.getState();
  const inList = ui.modal?.type === 'widget' && ui.modal.kind === 'reading';
  ui.toast(
    additions.length ? t('reading.saved', { n: additions.length }) : t('reading.exists'),
    inList ? undefined : { label: t('reading.view'), run: openReading },
  );
  return additions.length;
}

export function markRead(url: string, read: boolean) {
  useData.setState((s) => ({
    reading: s.reading.map((x) => (x.url === url ? { ...x, read } : x)),
  }));
}

export function removeReading(url: string) {
  const list = useData.getState().reading;
  const index = list.findIndex((x) => x.url === url);
  const item = list[index];
  if (!item) return;
  useData.setState({ reading: list.filter((x) => x !== item) });
  useUI.getState().toast(t('reading.removed'), {
    label: t('common.undo'),
    run: () => {
      const next = [...useData.getState().reading];
      if (next.some((x) => x.url === url)) return;
      next.splice(index, 0, item);
      useData.setState({ reading: next });
    },
  });
}
