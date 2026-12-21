import { useChoiceStrip } from '@/components/ui/useChoiceStrip';
import { Suspense, useEffect, useRef } from 'react';
import { Loader2, MapPin } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { cityKey, useData } from '@/store/data';
import { t } from '@/i18n';
import type { WidgetKind } from '@/store/types';
import { useUI } from '@/store/ui';
import { widgetDef } from '@/widgets/registry';

/** 组件详情：单击组件后打开，内容由各组件的 panel 提供 */
export function WidgetPanel({ kind, id }: { kind: WidgetKind; id: string }) {
  const close = useUI((s) => s.closeModal);
  const def = widgetDef(kind);
  const Panel = def.panel;
  const Icon = def.icon;
  if (!Panel) return null;
  return (
    <Modal
      onClose={close}
      title={
        <span className="flex items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-accent-soft text-accent">
            <Icon size={18} aria-hidden />
          </span>
          {def.name}
        </span>
      }
      headerExtra={kind === 'weather' ? <WeatherCities id={id} /> : undefined}
      width={def.panelWidth ?? 560}
    >
      {kind === 'weather' && <Favorites compact />}
      <Suspense
        fallback={
          <div className="flex h-60 items-center justify-center text-muted">
            <Loader2 className="animate-spin" size={20} />
          </div>
        }
      >
        <Panel id={id} />
        <FocusWhenReady />
      </Suspense>
    </Modal>
  );
}

/** 面板按需加载，可能比弹窗晚到。到了再把焦点交给它标记的位置，打开就能打字或操作 */
function FocusWhenReady() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const dialog = ref.current?.closest('[role="dialog"]');
    const focused = document.activeElement;
    if (dialog && (focused === dialog || !dialog.contains(focused)))
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true });
  }, []);
  return <span ref={ref} hidden />;
}

function Favorites({ compact = false }: { compact?: boolean }) {
  const city = useData((s) => s.city);
  const saved = useData((s) => s.savedCities);
  const setCity = useData((s) => s.setCity);
  const { ref, recenter } = useChoiceStrip(saved.map(cityKey).join('|'), cityKey(city));
  if (!saved.length) return null;
  return (
    <div
      ref={ref}
      role="group"
      aria-label={t('city.saved')}
      className={
        'scroll-none relative flex min-w-0 gap-1 overflow-x-auto overscroll-x-contain ' +
        (compact ? 'mx-4 mb-2 shrink-0 sm:hidden' : 'max-sm:hidden')
      }
    >
      {saved.map((c) => (
        <button
          key={cityKey(c)}
          aria-pressed={cityKey(c) === cityKey(city)}
          onClick={() => (cityKey(c) === cityKey(city) ? recenter() : setCity(c))}
          className="max-w-28 shrink-0 truncate rounded-full px-2.5 py-1.5 text-[13px] text-muted hover:bg-hover aria-pressed:bg-accent-soft aria-pressed:font-semibold aria-pressed:text-accent"
          title={c.admin || c.name}
        >
          {c.name}
        </button>
      ))}
    </div>
  );
}

function WeatherCities({ id }: { id: string }) {
  return (
    <div className="flex min-w-0 max-w-[calc(100%-165px)] items-center gap-2 max-sm:max-w-none">
      <Favorites />

      <button
        className="flex shrink-0 items-center gap-1 rounded-full bg-soft px-3 py-1.5 text-[13px] font-medium hover:bg-hover"
        onClick={() =>
          useUI
            .getState()
            .openModal({ type: 'city', back: { type: 'widget', kind: 'weather', id } })
        }
      >
        <MapPin size={14} />
        <span className="max-[360px]:sr-only">{t('weather.switchCity')}</span>
      </button>
    </div>
  );
}
