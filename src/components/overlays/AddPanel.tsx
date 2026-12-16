import { useRef, useState } from 'react';
import { ListPlus, ChevronDown, Folder, Globe, LayoutGrid, PencilRuler, X } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { IconButton } from '@/components/ui/controls';
import { activeGroup, useDesktop } from '@/store/desktop';
import type { WidgetKind } from '@/store/types';
import { useUI } from '@/store/ui';
import { cn } from '@/lib/utils';
import { t } from '@/i18n';
import { CustomForm, Library } from './SiteEditor';
import { BatchSites, type Source } from './BatchSites';
import { WidgetStore } from './WidgetStore';

const sections = [
  { key: 'widgets', icon: LayoutGrid, label: 'site.tab.widgets' },
  { key: 'library', icon: Globe, label: 'widgets.nav.library' },
  { key: 'custom', icon: PencilRuler, label: 'widgets.nav.custom' },
  { key: 'batch', icon: ListPlus, label: 'batch.title' },
] as const;
type Tab = (typeof sections)[number]['key'];

export default function AddPanel({ initial, containerId }: { initial: Tab; containerId?: string }) {
  const close = useUI((s) => s.closeModal);
  const groups = useDesktop((s) => s.groups);
  const current = useDesktop(activeGroup);
  const [target, setTarget] = useState(containerId ?? current.id);
  const group = groups.find((g) => g.id === target) ?? current;
  const [tab, setTab] = useState(initial);
  const [visited, setVisited] = useState(() => new Set([initial]));
  const [expanded, setExpanded] = useState<WidgetKind | null>(null);
  const [seed, setSeed] = useState({ url: '', id: 0 });
  const panel = useRef<HTMLDivElement>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState('');
  const [batchText, setBatchText] = useState('');
  const [source, setSource] = useState<Source>('paste');
  function select(next: Tab) {
    setVisited((prev) => new Set(prev).add(next));
    setTab(next);
    if (next !== 'custom') setPending('');
    if (next !== 'widgets') setExpanded(null);
    if (next !== tab && !matchMedia('(pointer: coarse)').matches)
      requestAnimationFrame(() =>
        panel.current
          ?.querySelector<HTMLInputElement>('textarea, input:not([type="hidden"])')
          ?.focus({ preventScroll: true }),
      );
  }
  function customize(url: string) {
    if (url && dirty) setPending(url);
    else if (url) setSeed((prev) => ({ url, id: prev.id + 1 }));
    select('custom');
  }
  return (
    <Modal
      ariaLabel={t('widgets.title')}
      onClose={() => (expanded ? setExpanded(null) : close())}
      width={1024}
      className="add-panel h-[730px]"
    >
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-2 border-b border-line px-6 max-sm:px-4">
        <div className="flex h-[72px] items-center gap-6 max-md:h-14">
          <img src={import.meta.env.BASE_URL + 'icon.svg'} alt={t('app.name')} className="size-8" />
          <nav className="flex h-full items-stretch gap-5 max-lg:gap-2 max-md:hidden">
            {sections.map(({ key, icon: Icon, label }) => (
              <button
                key={key}
                aria-current={key === tab ? 'page' : undefined}
                onClick={() => select(key)}
                className={cn(
                  'flex items-center gap-2 border-b-[2.5px] px-1 text-[15px] font-medium transition-colors',
                  key === tab
                    ? 'border-accent text-accent'
                    : 'border-transparent text-muted hover:text-fg',
                )}
              >
                <Icon size={17} />
                {t(label)}
              </button>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-[13px] text-muted lg:block">{t('widgets.addTo')}</span>
          <label className="relative flex items-center rounded-[11px] bg-field transition hover:bg-hover">
            <Folder size={15} className="pointer-events-none absolute left-3 text-muted" />
            <select
              aria-label={t('widgets.addTo')}
              value={group.id}
              onChange={(e) => setTarget(e.target.value)}
              className="h-9 max-w-40 cursor-pointer appearance-none truncate rounded-[11px] bg-transparent pl-9 pr-8 text-[13px] font-medium max-md:max-w-32"
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-3 text-muted" />
          </label>
          <div className="h-5 w-px bg-line" />
          <IconButton label={t('common.close')} onClick={close}>
            <X size={18} />
          </IconButton>
        </div>
        <nav className="flex w-full gap-1 pb-2 md:hidden">
          {sections.map(({ key, label }) => (
            <button
              key={key}
              aria-current={key === tab ? 'page' : undefined}
              onClick={() => select(key)}
              className={cn(
                'min-h-9 flex-1 rounded-lg text-[13px] max-sm:text-xs font-medium',
                key === tab ? 'bg-accent-soft text-accent' : 'text-muted',
              )}
            >
              {t(label)}
            </button>
          ))}
        </nav>
      </header>
      {/* 只在首次访问时挂载，保留搜索、尺寸、滚动位置和自定义草稿。 */}
      {sections.map(
        ({ key }) =>
          visited.has(key) && (
            <div
              key={key}
              ref={key === tab ? panel : undefined}
              className={cn('min-h-0 flex-1 flex-col', tab === key ? 'flex' : 'hidden')}
            >
              {key === 'widgets' ? (
                <WidgetStore
                  group={group}
                  visible={tab === key}
                  expanded={expanded}
                  setExpanded={setExpanded}
                />
              ) : key === 'batch' ? (
                <BatchSites
                  group={group}
                  onDone={close}
                  source={source}
                  setSource={setSource}
                  text={batchText}
                  setText={setBatchText}
                />
              ) : key === 'library' ? (
                <Library group={group} customize={customize} />
              ) : (
                <>
                  {pending && (
                    <div className="mx-5 mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-accent-soft p-3 text-[13px]">
                      <span className="min-w-0 flex-1 truncate">
                        {t('add.replace', { url: pending })}
                      </span>
                      <button className="text-muted" onClick={() => setPending('')}>
                        {t('common.cancel')}
                      </button>
                      <button
                        className="font-medium text-accent"
                        onClick={() => {
                          setSeed((prev) => ({ url: pending, id: prev.id + 1 }));
                          setPending('');
                          setDirty(false);
                        }}
                      >
                        {t('add.useSite')}
                      </button>
                    </div>
                  )}
                  <CustomForm
                    key={seed.id}
                    initialUrl={seed.url}
                    onPasteLinks={(value) => {
                      setBatchText((prev) =>
                        [prev.trim(), value.trim()].filter(Boolean).join('\n'),
                      );
                      setSource('paste');
                      select('batch');
                    }}
                    group={group}
                    onDirty={() => setDirty(true)}
                    onDone={close}
                  />
                </>
              )}
            </div>
          ),
      )}
    </Modal>
  );
}
