import { ArrowUpRight } from 'lucide-react';
import { t } from '@/i18n';
import { hotName, hotSource } from '@/lib/hot';
import { useSettings } from '@/store/settings';

/** 榜单未连接或加载失败时，直接去平台看 */
export function HotVisit({ id }: { id: string }) {
  const newTab = useSettings((s) => s.openInNewTab);
  const source = hotSource(id);
  if (!source) return null;
  return (
    <a
      href={source.url}
      target={newTab ? '_blank' : undefined}
      rel="noopener noreferrer"
      draggable={false}
      className="flex items-center justify-center gap-1 text-xs opacity-75 hover:underline hover:opacity-100"
    >
      {t('hot.visit', { name: hotName(source) })}
      <ArrowUpRight size={12} />
    </a>
  );
}
