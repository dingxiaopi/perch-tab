import type { useTranslation } from './data';
import { t } from './messages';

export function statusText({
  status,
  progress,
}: Pick<ReturnType<typeof useTranslation.getState>, 'status' | 'progress'>): string {
  if (status === 'idle') return '';
  if (status !== 'working') return t(status);
  return progress === undefined ? t('working') : t('download', { n: progress });
}
