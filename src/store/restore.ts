/** 用备份内容替换当前数据：先校验，再存一份当前数据，最后写入并刷新各个 store。 */
import { resetApprovals } from '@/lib/siteAccess';
import { parseBackup, writeBackup } from '@/lib/backup';
import { snapshotBeforeChange } from '@/lib/snapshots';
import { useData } from './data';
import { useDesktop } from './desktop';
import { useProjects } from './projects';
import { useSettings } from './settings';

export async function applyBackup(text: string) {
  // 先完整校验再写入：坏文件不会覆盖任何现有数据
  const entries = parseBackup(text);
  await snapshotBeforeChange();
  if (entries.some(([name]) => name === 'lifetab:data')) resetApprovals();
  writeBackup(entries);
  await Promise.all([
    useDesktop.persist.rehydrate(),
    useSettings.persist.rehydrate(),
    useData.persist.rehydrate(),
    useProjects.persist.rehydrate(),
  ]);
}
