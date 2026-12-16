import { useEffect, useState } from 'react';
import { AnimatePresence, m as motion } from 'motion/react';
import { findItem } from '@/lib/layout';
import { useDesktop } from '@/store/desktop';
import type { FolderItem } from '@/store/types';
import { useUI } from '@/store/ui';
import { Grid } from '@/components/shell/Grid';
import { useEscape } from '@/components/ui/Modal';
import { t } from '@/i18n';

export function FolderHost() {
  const folderId = useUI((s) => s.folderId);
  const folder = useDesktop((s) => (folderId ? findItem(s.groups, folderId) : null));
  const valid = folder?.type === 'folder' ? folder : null;
  return <AnimatePresence>{valid && <FolderView key={valid.id} folder={valid} />}</AnimatePresence>;
}

function FolderView({ folder }: { folder: FolderItem }) {
  const close = () => useUI.getState().openFolder(null);
  const dragging = useUI((s) => !!s.dragId);
  const [name, setName] = useState(folder.name);
  useEscape(close, !dragging);
  useEffect(() => setName(folder.name), [folder.name]);

  const commitName = () => {
    const v = name.trim() || t('common.folder');
    if (v !== folder.name) useDesktop.getState().updateItem<FolderItem>(folder.id, { name: v });
    setName(v);
  };

  const cols = Math.min(6, Math.max(4, Math.ceil(Math.sqrt(folder.children.length * 1.6))));

  return (
    <motion.div
      className="fixed inset-0 z-40 flex items-center justify-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div
        className="absolute inset-0 bg-black/25 backdrop-blur-xl"
        style={{ pointerEvents: dragging ? 'none' : 'auto' }}
        onClick={close}
      />
      <motion.div
        className="relative flex flex-col items-center"
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.92, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          className="text-on-wall mb-5 w-[320px] rounded-xl bg-transparent px-3 py-1 text-center text-[24px] font-semibold text-white outline-none transition-colors hover:bg-white/10 focus:bg-white/15"
          aria-label={t('desk.folderName')}
          spellCheck={false}
        />
        <div
          data-folder-panel
          className="glass scroll-thin max-h-[62vh] overflow-y-auto rounded-[32px] bg-white/14 px-9 py-8"
          style={{ minWidth: 300 }}
        >
          <Grid items={folder.children} containerId={folder.id} cols={cols} inFolder />
        </div>
        <p className="text-on-wall mt-4 text-[12px] text-white/60">{t('desk.dragOutHint')}</p>
      </motion.div>
    </motion.div>
  );
}
