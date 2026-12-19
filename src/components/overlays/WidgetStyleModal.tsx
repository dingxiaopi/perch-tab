import { Suspense, useState, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { t } from '@/i18n';
import { findItem } from '@/lib/layout';
import { useDesktop } from '@/store/desktop';
import { useSettings } from '@/store/settings';
import { SKINS, skinStyle } from '@/widgets/skins';
import { WIDGET_SKINS, parseSize, type WidgetItem } from '@/store/types';
import { useUI } from '@/store/ui';
import { WIDGETS, widgetRadius } from '@/widgets/registry';
import { Button, Segmented, Slider, TextInput } from '../ui/controls';
import { Modal } from '../ui/Modal';

export default function WidgetStyleModal({ id }: { id: string }) {
  const item = useDesktop((s) => findItem(s.groups, id));
  const close = useUI((s) => s.closeModal);
  return (
    <Modal title={t('style.title')} onClose={close} width={450}>
      {item?.type === 'widget' && <Editor widget={item} close={close} />}
    </Modal>
  );
}

function Editor({ widget, close }: { widget: WidgetItem; close: () => void }) {
  const def = WIDGETS[widget.kind];
  const [name, setName] = useState(widget.name ?? '');
  const [skin, setSkin] = useState(widget.skin);
  const [surface, setSurface] = useState(widget.surface);
  const [radius, setRadius] = useState(widget.radius);
  const global = useSettings((s) => s.widgetStyle);
  const defaultRadius = useSettings((s) =>
    Math.round(Math.min(30, Math.max(10, (s.iconSize * s.iconRadius) / 80))),
  );
  const own = ['notes', 'weather', 'countdown', 'holiday'].includes(widget.kind);
  const { cols, rows } = parseSize(widget.size);
  const Comp = def.component;
  const stage = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(410);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(stage.current!);
    return () => observer.disconnect();
  }, []);

  function save() {
    const desk = useDesktop.getState();
    if (
      (name.trim() || undefined) === widget.name &&
      skin === widget.skin &&
      surface === widget.surface &&
      radius === widget.radius
    )
      return close();
    desk.checkpoint();
    desk.updateItem<WidgetItem>(widget.id, {
      name: name.trim() || undefined,
      skin,
      surface,
      radius,
    });
    close();
  }
  return (
    <div className="scroll-thin min-h-0 space-y-4 overflow-y-auto px-5 pb-5">
      <div
        className={cn(
          'relative flex flex-col items-center gap-1 overflow-hidden rounded-2xl py-4',
          cols >= 4 && 'pt-9',
        )}
        ref={stage}
        style={{ background: def.tint }}
      >
        <span className="absolute top-2 left-2 rounded-md bg-black/30 px-1.5 py-0.5 text-[10px] text-white">
          {t('style.sample')}
        </span>
        <div
          inert
          aria-hidden
          className="wskin pointer-events-none"
          data-wstyle={skin ? 'glass' : (surface ?? global)}
          data-skin={skin}
          data-surface={surface}
          style={{
            ...widgetRadius(radius),
            ...skinStyle(skin),
            width: 94 * cols - 34,
            height: 94 * rows - 34,
            zoom: Math.min(1, 175 / (94 * rows - 34), (width - 24) / (94 * cols - 34)),
          }}
        >
          <Suspense fallback={null}>
            <Comp
              id={'preview-' + widget.kind}
              preview
              size={widget.size}
              cols={cols}
              rows={rows}
            />
          </Suspense>
        </div>
        <div className="text-on-wall max-w-full truncate px-2 text-xs text-white">
          {name.trim() || def.name}
        </div>
      </div>
      <div className="space-y-1.5">
        <div className="text-xs font-medium text-muted">{t('style.name')}</div>
        <TextInput
          aria-label={t('style.name')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={32}
          placeholder={def.name}
        />
      </div>
      {!['almanac', 'notes', 'weather'].includes(widget.kind) && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>{t('style.skin')}</span>
            <span>{t(skin ? `skin.${skin}` : 'style.original')}</span>
          </div>
          <div className="flex gap-2">
            {([undefined, ...WIDGET_SKINS] as const).map((k) => {
              const title = t(k ? `skin.${k}` : 'style.original');
              return (
                <button
                  key={k ?? 'original'}
                  title={title}
                  aria-label={title}
                  aria-pressed={skin === k}
                  onClick={() => setSkin(k)}
                  className={cn(
                    'relative h-8 flex-1 rounded-lg bg-field transition hover:brightness-110',
                    skin === k && 'ring-2 ring-accent ring-offset-2 ring-offset-panel-solid',
                  )}
                  style={{ background: k ? SKINS[k] : undefined }}
                >
                  {!k && (
                    <span className="absolute left-1/2 top-1/2 h-px w-5 -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-muted" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {own ? (
        ['weather', 'notes'].includes(widget.kind) && (
          <p className="text-xs text-muted">{t('style.own')}</p>
        )
      ) : (
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-muted">{t('set.widgetStyle')}</div>
          <Segmented
            className="w-full [&>button]:px-1"
            value={skin ? 'skin' : (surface ?? 'default')}
            onChange={(v) => {
              setSkin(undefined);
              setSurface(v === 'default' || v === 'skin' ? undefined : v);
            }}
            options={[
              { value: 'default', label: t('style.follow') },
              ...(widget.kind === 'almanac'
                ? []
                : [{ value: 'glass' as const, label: t('set.glass') }]),
              { value: 'light', label: t('set.light') },
              { value: 'dark', label: t('set.dark') },
            ]}
          />
        </div>
      )}
      <div className="space-y-2">
        <div className="flex justify-between text-xs font-medium text-muted">
          {t('style.radius')}
          <button
            className="text-accent disabled:text-muted"
            disabled={radius === undefined}
            onClick={() => setRadius(undefined)}
          >
            {t('style.follow')}
          </button>
        </div>
        <Slider
          label={t('style.radius')}
          value={radius ?? defaultRadius}
          min={0}
          max={36}
          onChange={setRadius}
          format={(v) => v + 'px'}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          className="mr-auto text-[13px] text-muted hover:text-fg"
          onClick={() => {
            setSkin(undefined);
            setRadius(undefined);
            setName('');
            setSurface(undefined);
          }}
        >
          {t('style.reset')}
        </button>
        <Button variant="ghost" onClick={close}>
          {t('common.cancel')}
        </Button>
        <Button variant="primary" onClick={save}>
          {t('common.save')}
        </Button>
      </div>
    </div>
  );
}
