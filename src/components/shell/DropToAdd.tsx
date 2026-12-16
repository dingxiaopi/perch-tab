/**
 * 把链接拖到桌面即可添加：从地址栏、书签栏、其它网页拖进来都行。
 * 图标的拖拽排序用的是 Pointer Events，和这里的原生拖放互不干扰。
 */
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, m as motion } from 'motion/react';
import { Plus } from 'lucide-react';
import { lookupBrand, siteName } from '@/data/sites';
import { t } from '@/i18n';
import { allSites } from '@/lib/layout';
import { guessName, hostOf, normalizeUrl, urlKey } from '@/lib/url';
import { uid } from '@/lib/utils';
import { activeGroup, useDesktop } from '@/store/desktop';
import { useUI } from '@/store/ui';

/** 拖动的东西里有没有链接（拖文件进来不处理） */
function hasLink(dt: DataTransfer | null): boolean {
  if (!dt) return false;
  const types = [...dt.types];
  return (
    !types.includes('Files') && (types.includes('text/uri-list') || types.includes('text/plain'))
  );
}

/** 从拖放数据里取出网址和链接文字 */
export function readDrop(
  dt: Pick<DataTransfer, 'getData'>,
): { url: string; title?: string } | null {
  const list = dt
    .getData('text/uri-list')
    .split(/\r?\n/)
    .find((l) => l && !l.startsWith('#'));
  const plain = dt.getData('text/plain').trim();
  const url = normalizeUrl(list || plain);
  if (!url || !/^https?:/.test(url)) return null;
  // 拖网页里的链接时，text/html 里带着链接文字
  const html = dt.getData('text/html');
  const text = html
    ? new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim()
    : '';
  const title = text && text !== url && text.length <= 40 ? text : undefined;
  return { url, title };
}

export function DropToAdd() {
  const [over, setOver] = useState(false);
  const depth = useRef(0);
  const groupName = useDesktop((s) => activeGroup(s).name);

  useEffect(() => {
    // 有弹窗时（例如导入书签可以拖文件）不接管
    const busy = () => !!useUI.getState().modal || useUI.getState().standby;
    const onEnter = (e: DragEvent) => {
      if (busy() || !hasLink(e.dataTransfer)) return;
      depth.current++;
      setOver(true);
    };
    const onOver = (e: DragEvent) => {
      if (busy() || !hasLink(e.dataTransfer)) return;
      e.preventDefault();
      e.dataTransfer!.dropEffect = 'copy';
    };
    const onLeave = () => {
      depth.current = Math.max(0, depth.current - 1);
      if (!depth.current) setOver(false);
    };
    const onDrop = (e: DragEvent) => {
      depth.current = 0;
      setOver(false);
      if (busy() || !hasLink(e.dataTransfer)) return;
      e.preventDefault();
      const got = readDrop(e.dataTransfer!);
      const ui = useUI.getState();
      if (!got) return ui.toast(t('drop.invalid'));
      const desk = useDesktop.getState();
      const group = activeGroup(desk);
      if (allSites([group]).some((s) => urlKey(s.url) === urlKey(got.url)))
        return ui.toast(t('drop.exists', { group: group.name }));
      const brand = lookupBrand(hostOf(got.url));
      const name =
        (brand?.name && siteName({ name: brand.name })) || got.title || guessName(got.url);
      desk.checkpoint();
      desk.addItem({ id: uid('s'), type: 'site', name, url: got.url, icon: { mode: 'auto' } });
      ui.toast(t('common.added', { name }), {
        label: t('common.undo'),
        run: () => useDesktop.getState().undo(),
      });
    };
    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragover', onOver);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, []);

  return (
    <AnimatePresence>
      {over && (
        <motion.div
          className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center bg-black/25 backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          <div className="absolute inset-5 rounded-[28px] border-2 border-dashed border-white/60" />
          <div className="glass flex items-center gap-2 rounded-full bg-white/20 px-5 py-3 text-[15px] font-medium text-white">
            <Plus size={18} />
            {t('drop.hint', { group: groupName })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
