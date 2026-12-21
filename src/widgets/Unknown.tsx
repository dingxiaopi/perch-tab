/** 本机版本不认识的组件：多半是另一台设备用了更新的版本。保留位置和数据，不丢弃。 */
import { PackageOpen } from 'lucide-react';
import { t } from '@/i18n';
import { WidgetShell } from './shell';

export default function Unknown() {
  return (
    <WidgetShell className="flex flex-col items-center justify-center gap-1.5 p-3 text-center">
      <PackageOpen size={26} strokeWidth={1.6} aria-hidden />
      <span className="text-[12.5px] font-medium">{t('widget.unknown.name')}</span>
      <span className="text-[11px] text-[var(--w-muted)]">{t('widget.unknown.desc')}</span>
    </WidgetShell>
  );
}
