import { lookupBrand, siteName } from '@/data/sites';
import { t } from '@/i18n';
import { allSites } from '@/lib/layout';
import { guessName, hostOf, urlKey } from '@/lib/url';
import { uid } from '@/lib/utils';
import { activeGroup, useDesktop } from './desktop';
import { useUI } from './ui';

/** 把一个网页加到当前分组：已存在则提示，常用网站用本地的名称和图标 */
export function addLinkToDesktop({ url, title }: { url: string; title?: string }): boolean {
  const ui = useUI.getState();
  const desk = useDesktop.getState();
  const group = activeGroup(desk);
  if (allSites([group]).some((s) => urlKey(s.url) === urlKey(url))) {
    ui.toast(t('drop.exists', { group: group.name }));
    return false;
  }
  const brand = lookupBrand(hostOf(url));
  const name = (brand?.name && siteName({ name: brand.name })) || title || guessName(url);
  desk.checkpoint();
  desk.addItem({ id: uid('s'), type: 'site', name, url, icon: { mode: 'auto' } });
  ui.toast(t('common.added', { name }), {
    label: t('common.undo'),
    run: () => useDesktop.getState().undo(),
  });
  return true;
}
