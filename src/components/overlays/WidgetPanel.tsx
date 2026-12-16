import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import type { WidgetKind } from '@/store/types';
import { useUI } from '@/store/ui';
import { WIDGETS } from '@/widgets/registry';

/** 组件详情：单击组件后打开，内容由各组件的 panel 提供 */
export function WidgetPanel({ kind, id }: { kind: WidgetKind; id: string }) {
  const close = useUI((s) => s.closeModal);
  const def = WIDGETS[kind];
  const Panel = def.panel;
  if (!Panel) return null;
  return (
    <Modal onClose={close} title={def.name} width={def.panelWidth ?? 560}>
      <Suspense
        fallback={
          <div className="flex h-60 items-center justify-center text-muted">
            <Loader2 className="animate-spin" size={20} />
          </div>
        }
      >
        <Panel id={id} />
      </Suspense>
    </Modal>
  );
}
