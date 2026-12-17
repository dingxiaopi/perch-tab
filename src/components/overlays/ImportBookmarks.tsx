/**
 * 导入书签：插件里直接读取浏览器书签（按需申请 bookmarks 权限），
 * 网页版通过浏览器导出的书签 .html 文件导入。可选择文件夹、导入到新分组或当前分组。
 */
import { useMemo, useRef, useState } from 'react';
import { BookMarked, Check, FileUp, FolderOpen, Minus } from 'lucide-react';
import {
  bookmarksToItems,
  flattenFolders,
  fromChromeTree,
  parseBookmarkHtml,
  type FlatFolder,
} from '@/lib/bookmarks';
import { allSites, insertItem } from '@/lib/layout';
import { cn, isExtension } from '@/lib/utils';
import { useDesktop } from '@/store/desktop';
import { useUI } from '@/store/ui';
import { Button, Segmented, TextInput } from '../ui/controls';
import { Modal } from '../ui/Modal';
import { t } from '@/i18n';

type Target = 'new' | 'current';

export function ImportBookmarks() {
  const close = () => useUI.getState().closeModal();
  const [folders, setFolders] = useState<FlatFolder[] | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [target, setTarget] = useState<Target>('new');
  const [groupName, setGroupName] = useState(() => t('defaults.bookmarks'));
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const activeName = useDesktop((s) => s.groups.find((g) => g.id === s.activeGroupId)?.name);

  const load = (list: FlatFolder[]) => {
    if (!list.length) {
      setError(t('import.noUrls'));
      return;
    }
    setError('');
    setFolders(list);
    setChecked(new Set(list.map((f) => f.key)));
  };

  const readFile = async (file: File) => {
    try {
      load(flattenFolders(parseBookmarkHtml(await file.text())));
    } catch {
      setError(t('import.badFile'));
    }
  };

  const readBrowser = async () => {
    try {
      const granted = await chrome.permissions.request({ permissions: ['bookmarks'] });
      if (!granted) return setError(t('import.needPermission'));
      load(flattenFolders(fromChromeTree(await chrome.bookmarks.getTree())));
    } catch {
      setError(t('import.readFailed'));
    }
  };

  const selected = useMemo(
    () => (folders ?? []).filter((f) => checked.has(f.key)),
    [folders, checked],
  );
  const total = selected.reduce((n, f) => n + f.links.length, 0);
  const allOn = !!folders && checked.size === folders.length;

  const toggle = (key: string) =>
    setChecked((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const doImport = () => {
    const desk = useDesktop.getState();
    const existing = new Set(allSites(desk.groups).map((s) => s.url));
    const { items, added, skipped } = bookmarksToItems(selected, existing);
    if (!added) {
      useUI.getState().toast(t(skipped ? 'import.allExist' : 'import.noUrls'));
      return;
    }
    if (target === 'new') {
      desk.addGroupWithItems(groupName.trim() || t('defaults.bookmarks'), 'Star', items);
    } else {
      desk.checkpoint();
      let groups = desk.groups;
      for (const it of items) groups = insertItem(groups, desk.activeGroupId, it);
      desk.replaceGroups(groups);
    }
    close();
    useUI
      .getState()
      .toast(
        skipped ? t('import.doneSkipped', { n: added, skipped }) : t('import.done', { n: added }),
        {
          label: t('common.undo'),
          run: () => useDesktop.getState().undo(),
        },
      );
  };

  return (
    <Modal onClose={close} title={t('import.title')} subtitle={t('import.subtitle')} width={560}>
      {!folders ? (
        <div
          className="px-6 pb-6"
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const f = e.dataTransfer.files[0];
            if (f) void readFile(f);
          }}
        >
          {isExtension && (
            <button
              onClick={() => void readBrowser()}
              className="mb-3 flex w-full items-center gap-3 rounded-2xl bg-accent-soft px-4 py-4 text-left transition-transform active:scale-[0.99]"
            >
              <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-white">
                <BookMarked size={20} />
              </span>
              <span>
                <span className="block text-[14.5px] font-medium text-fg">
                  {t('import.fromBrowser')}
                </span>
                <span className="block text-[12.5px] text-muted">
                  {t('import.fromBrowserDesc')}
                </span>
              </span>
            </button>
          )}
          <button
            onClick={() => fileRef.current?.click()}
            className={cn(
              'flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed px-4 py-8 text-center transition-colors',
              dragOver ? 'border-accent bg-accent-soft' : 'border-line hover:bg-hover',
            )}
          >
            <FileUp size={26} className="text-muted" />
            <span className="text-[14px] font-medium text-fg">{t('import.fromFile')}</span>
            <span className="max-w-[400px] text-[12px] leading-relaxed text-muted">
              {t('import.fromFileDesc')}
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".html,.htm,text/html"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void readFile(f);
              e.target.value = '';
            }}
          />
          {error && <p className="mt-3 text-center text-[12.5px] text-[#ff453a]">{error}</p>}
          <button
            onClick={() => useUI.getState().openModal({ type: 'migrate' })}
            className="mx-auto mt-4 block text-[12.5px] text-accent hover:underline"
          >
            {t('import.orMigrate')}
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between px-6 pb-2">
            <button
              onClick={() => setChecked(allOn ? new Set() : new Set(folders.map((f) => f.key)))}
              className="flex items-center gap-2 text-[13px] text-muted hover:text-fg"
            >
              <CheckBox state={allOn ? 'on' : checked.size ? 'some' : 'off'} />
              {t('import.selectAll', { n: folders.length })}
            </button>
            <button
              onClick={() => setFolders(null)}
              className="text-[12.5px] text-muted hover:text-fg"
            >
              {t('import.reselect')}
            </button>
          </div>
          <div className="scroll-thin mx-4 min-h-0 flex-1 overflow-y-auto rounded-2xl bg-soft p-1.5">
            {folders.map((f) => (
              <button
                key={f.key}
                onClick={() => toggle(f.key)}
                className="flex h-10 w-full items-center gap-2.5 rounded-xl pr-3 text-left text-fg hover:bg-hover"
                style={{ paddingLeft: 10 + Math.min(f.depth, 4) * 16 }}
              >
                <CheckBox state={checked.has(f.key) ? 'on' : 'off'} />
                <FolderOpen size={15} className="shrink-0 text-muted" />
                <span className="min-w-0 flex-1 truncate text-[13.5px]" title={f.path}>
                  {f.name}
                </span>
                <span className="shrink-0 text-[12px] tabular-nums text-faint">
                  {f.links.length}
                </span>
              </button>
            ))}
          </div>
          <div className="space-y-3 px-6 pb-5 pt-4">
            <div className="flex items-center gap-3">
              <span className="w-14 shrink-0 text-[13px] text-muted">{t('import.target')}</span>
              <Segmented<Target>
                value={target}
                onChange={setTarget}
                options={[
                  { value: 'new', label: t('import.newGroup') },
                  { value: 'current', label: t('import.currentGroup', { name: activeName ?? '' }) },
                ]}
              />
            </div>
            {target === 'new' && (
              <div className="flex items-center gap-3">
                <span className="w-14 shrink-0 text-[13px] text-muted">
                  {t('import.groupName')}
                </span>
                <TextInput
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  className="h-9 flex-1"
                  maxLength={12}
                />
              </div>
            )}
            <div className="flex items-center justify-end gap-2 pt-1">
              <span className="mr-auto text-[12.5px] text-muted">
                {t('import.summary', { n: total })}
              </span>
              <Button onClick={close}>{t('common.cancel')}</Button>
              <Button variant="primary" disabled={!total} onClick={doImport}>
                {t('import.submit')}
              </Button>
            </div>
          </div>
        </>
      )}
    </Modal>
  );
}

export function CheckBox({ state }: { state: 'on' | 'off' | 'some' }) {
  return (
    <span
      className={cn(
        'flex size-[18px] shrink-0 items-center justify-center rounded-[6px] border-[1.5px] transition-colors',
        state === 'off' ? 'border-faint' : 'border-accent bg-accent text-white',
      )}
    >
      {state === 'on' && <Check size={12} strokeWidth={3} />}
      {state === 'some' && <Minus size={12} strokeWidth={3} />}
    </span>
  );
}
