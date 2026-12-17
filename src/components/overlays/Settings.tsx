import { lazy, Suspense, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, m as motion } from 'motion/react';
import {
  ArrowRightLeft,
  BookMarked,
  Clock,
  Database,
  Download,
  Image as ImageIcon,
  Info,
  LayoutGrid,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  WandSparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Button,
  ColorDots,
  Kbd,
  Segmented,
  Slider,
  Switch,
  TextInput,
} from '@/components/ui/controls';
import { Modal } from '@/components/ui/Modal';
import { EngineIcon, useEngines } from '@/components/shell/SearchBox';
import { SiteIcon } from '@/components/shell/SiteIcon';
import { GRADIENTS, LIVES, PHOTOS, SOLID_COLORS, type Wallpaper } from '@/data/wallpapers';
import { idbSet } from '@/lib/idb';
import { normalizeUrl } from '@/lib/url';
import { BackupError, clearAllData, exportBackup, parseBackup, writeBackup } from '@/lib/backup';
import { cn, uid } from '@/lib/utils';
import { useProjects } from '@/store/projects';
import { useData } from '@/store/data';
import { useDesktop } from '@/store/desktop';
import { DEFAULT_SETTINGS, useSettings, type Settings as S } from '@/store/settings';
import { cloudAvailable, setCloudSync, syncNow, useCloud } from '@/store/cloud';
import { useUI } from '@/store/ui';
import { locale, t, type MessageKey } from '@/i18n';
import { Studio } from './Studio';
import { useTour } from '@/components/shell/Onboarding';

const TABS = [
  { id: 'appearance', label: 'set.tab.appearance' as MessageKey, icon: Palette },
  { id: 'studio', label: 'studio.title' as MessageKey, icon: WandSparkles },
  { id: 'wallpaper', label: 'set.tab.wallpaper' as MessageKey, icon: ImageIcon },
  { id: 'icons', label: 'set.tab.icons' as MessageKey, icon: LayoutGrid },
  { id: 'clock', label: 'set.tab.clock' as MessageKey, icon: Clock },
  { id: 'search', label: 'set.tab.search' as MessageKey, icon: Search },
  { id: 'general', label: 'set.tab.general' as MessageKey, icon: SlidersHorizontal },
  { id: 'data', label: 'set.tab.data' as MessageKey, icon: Database },
  { id: 'about', label: 'set.tab.about' as MessageKey, icon: Info },
] as const;

type TabId = (typeof TABS)[number]['id'];

export function SettingsModal({ tab: initial }: { tab?: string }) {
  const close = useUI((s) => s.closeModal);
  const [tab, setTabState] = useState<TabId>(
    (TABS.find((x) => x.id === initial)?.id ?? 'appearance') as TabId,
  );
  // 当前页签同时记在 UI store 里：切换语言会重新挂载界面，页签不能丢
  const setTab = (id: TabId) => {
    setTabState(id);
    useUI.setState({ modal: { type: 'settings', tab: id } });
  };

  return (
    <Modal
      onClose={close}
      ariaLabel={t('set.title')}
      width={880}
      className="h-[min(640px,calc(100vh-32px))] flex-row"
    >
      <nav className="scroll-thin flex w-[200px] max-md:w-14 max-md:px-2 shrink-0 flex-col overflow-y-auto gap-0.5 border-r border-line bg-soft p-3">
        <div className="mb-3 px-2.5 pt-2 text-[17px] font-semibold max-md:hidden">
          {t('set.title')}
        </div>
        {TABS.map((tb) => (
          <button
            key={tb.id}
            title={t(tb.label)}
            onClick={() => setTab(tb.id)}
            className={cn(
              'relative flex h-9 shrink-0 items-center gap-2.5 rounded-[10px] px-2.5 text-[13.5px] transition-colors',
              tab === tb.id ? 'text-white' : 'text-fg hover:bg-hover',
            )}
          >
            {tab === tb.id && (
              <motion.span
                layoutId="settings-tab"
                transition={{ type: 'spring', stiffness: 600, damping: 42 }}
                className="absolute inset-0 rounded-[10px] bg-accent"
              />
            )}
            <tb.icon size={16} className="relative" />
            <span className="relative max-md:sr-only">{t(tb.label)}</span>
          </button>
        ))}
      </nav>
      <div className="scroll-thin relative min-w-0 flex-1 overflow-y-auto">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -6 }}
            transition={{ duration: 0.16 }}
            className="px-7 pb-8 pt-6 max-md:px-4"
          >
            {tab === 'appearance' && <AppearanceTab />}
            {tab === 'studio' && <Studio />}
            {tab === 'wallpaper' && <WallpaperTab />}
            {tab === 'icons' && <IconsTab />}
            {tab === 'clock' && <ClockTab />}
            {tab === 'search' && <SearchTab />}
            {tab === 'general' && <GeneralTab />}
            {tab === 'data' && <DataTab />}
            {tab === 'about' && <AboutTab />}
          </motion.div>
        </AnimatePresence>
      </div>
    </Modal>
  );
}

/* ───────────── 通用排版 ───────────── */

function Title({ children, desc }: { children: ReactNode; desc?: ReactNode }) {
  return (
    <div className="mb-5">
      <h3 className="text-[20px] font-semibold tracking-[-0.01em]">{children}</h3>
      {desc && <p className="mt-1 text-[13px] text-muted">{desc}</p>}
    </div>
  );
}

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      {title && <h4 className="mb-2 px-1 text-[12.5px] font-medium text-muted">{title}</h4>}
      <div className="divide-y divide-[var(--panel-line)] overflow-hidden rounded-[14px] bg-card shadow-[inset_0_0_0_0.5px_var(--panel-line)]">
        {children}
      </div>
    </section>
  );
}

function Row({
  label,
  desc,
  children,
  stack,
}: {
  label: ReactNode;
  desc?: ReactNode;
  children: ReactNode;
  stack?: boolean;
}) {
  return (
    <div className={cn('flex gap-4 px-4 py-3', stack ? 'flex-col items-stretch' : 'items-center')}>
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] text-fg">{label}</div>
        {desc && <div className="mt-0.5 text-[12px] text-muted">{desc}</div>}
      </div>
      <div className={cn(stack ? 'w-full' : 'shrink-0')}>{children}</div>
    </div>
  );
}

function useSetting<K extends keyof S>(key: K): [S[K], (v: S[K]) => void] {
  const v = useSettings((s) => s[key]);
  return [v, (val) => useSettings.getState().set(key, val)];
}

function ToggleRow({ k, label, desc }: { k: keyof S; label: string; desc?: string }) {
  const [v, set] = useSetting(k);
  return (
    <Row label={label} desc={desc}>
      <Switch checked={!!v} onChange={(x) => set(x as never)} label={label} />
    </Row>
  );
}

function SliderRow({
  k,
  label,
  min,
  max,
  step,
  format,
}: {
  k: keyof S;
  label: string;
  min: number;
  max: number;
  step?: number;
  format?: (v: number) => string;
}) {
  const [v, set] = useSetting(k);
  return (
    <Row label={label}>
      <div className="w-[260px]">
        <Slider
          value={v as number}
          min={min}
          max={max}
          step={step}
          onChange={(x) => set(x as never)}
          format={format}
        />
      </div>
    </Row>
  );
}

/* ───────────── 外观 ───────────── */

function AppearanceTab() {
  const [theme, setTheme] = useSetting('theme');
  const [wstyle, setWstyle] = useSetting('widgetStyle');
  const [side, setSide] = useSetting('sidebarSide');
  return (
    <>
      <Title desc={t('set.appearance.desc')}>{t('set.tab.appearance')}</Title>
      <Section>
        <Row label={t('set.panelTheme')} desc={t('set.panelTheme.desc')}>
          <Segmented
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'auto', label: t('set.auto') },
              { value: 'light', label: t('set.light') },
              { value: 'dark', label: t('set.dark') },
            ]}
          />
        </Row>
        <Row label={t('set.widgetStyle')} desc={t('set.widgetStyle.desc')}>
          <Segmented
            value={wstyle}
            onChange={setWstyle}
            options={[
              { value: 'glass', label: t('set.glass') },
              { value: 'light', label: t('set.light') },
              { value: 'dark', label: t('set.dark') },
            ]}
          />
        </Row>
      </Section>
      <Section title={t('set.sidebar')}>
        <Row label={t('set.position')}>
          <Segmented
            value={side}
            onChange={setSide}
            options={[
              { value: 'left', label: t('set.left') },
              { value: 'right', label: t('set.right') },
            ]}
          />
        </Row>
        <ToggleRow k="sidebarAutoHide" label={t('set.autoHide')} desc={t('set.autoHide.desc')} />
      </Section>
      <Section title={t('set.mode')}>
        <ToggleRow k="minimal" label={t('set.minimal')} desc={t('set.minimal.desc')} />
        <ToggleRow k="dblclickMinimal" label={t('set.dblclickMinimal')} />
      </Section>
    </>
  );
}

/* ───────────── 壁纸 ───────────── */

const LiveWallpaper = lazy(() => import('@/components/shell/LiveWallpaper'));

function WallpaperTab() {
  const group = useDesktop((s) => s.groups.find((g) => g.id === s.activeGroupId));
  const [wp, setWp] = useSetting('wallpaper');
  const [url, setUrl] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const isActive = (w: Wallpaper) => wp.type === w.type && wp.value === w.value;

  const upload = async (f: File) => {
    const key = `upload-${Date.now()}`;
    await idbSet(key, f);
    setWp({ type: 'upload', value: key });
    useUI.getState().toast(t('set.wallpaperChanged'));
  };

  return (
    <>
      <Title desc={t('set.wallpaper.desc')}>{t('set.tab.wallpaper')}</Title>
      {group?.gradient && (
        <div className="mb-4 flex items-center justify-between gap-2 rounded-xl bg-accent-soft p-3 text-[13px]">
          {t('studio.override', { name: group.name })}
          <Button
            size="sm"
            onClick={() => useDesktop.getState().updateGroup(group.id, { gradient: undefined })}
          >
            {t('studio.global')}
          </Button>
        </div>
      )}

      <h4 className="mb-2 px-1 text-[12.5px] font-medium text-muted">{t('set.gradients')}</h4>
      <div className="mb-6 grid grid-cols-4 gap-2.5">
        {GRADIENTS.map((g) => (
          <Thumb
            key={g.id}
            active={isActive({ type: 'gradient', value: g.id })}
            onClick={() => setWp({ type: 'gradient', value: g.id })}
            label={g.name}
            style={{ background: g.css }}
          />
        ))}
      </div>

      <h4 className="mb-2 px-1 text-[12.5px] font-medium text-muted">{t('set.live')}</h4>
      <div className="mb-6 grid grid-cols-4 gap-2.5">
        {LIVES.map((l) => (
          <Thumb
            key={l.id}
            active={isActive({ type: 'live', value: l.id })}
            onClick={() => setWp({ type: 'live', value: l.id })}
            label={l.name}
            style={{ background: l.base }}
            badge={t('set.liveBadge')}
          >
            <Suspense fallback={null}>
              <LiveWallpaper id={l.id} />
            </Suspense>
          </Thumb>
        ))}
      </div>

      <h4 className="mb-2 px-1 text-[12.5px] font-medium text-muted">{t('set.photos')}</h4>
      <div className="mb-6 grid grid-cols-4 gap-2.5">
        <Thumb
          active={wp.type === 'bing'}
          onClick={() => setWp({ type: 'bing', value: 'today' })}
          label={t('set.bing')}
          style={{ background: 'linear-gradient(135deg,#0c8484,#22b3a5)' }}
          badge={t('set.bingBadge')}
        />
        {PHOTOS.map((p) => (
          <Thumb
            key={p.id}
            active={isActive({ type: 'photo', value: p.url })}
            onClick={() => setWp({ type: 'photo', value: p.url })}
            label={p.name}
            image={p.thumb}
          />
        ))}
      </div>

      <h4 className="mb-2 px-1 text-[12.5px] font-medium text-muted">{t('set.solid')}</h4>
      <div className="mb-6 px-1">
        <ColorDots
          value={wp.type === 'color' ? wp.value : undefined}
          colors={SOLID_COLORS}
          onChange={(c) => setWp({ type: 'color', value: c })}
        />
      </div>

      <Section title={t('set.custom')}>
        <Row label={t('set.upload')} desc={t('set.upload.desc')}>
          <Button onClick={() => fileRef.current?.click()}>
            <Upload size={14} /> {t('set.chooseImage')}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/mp4,video/webm,video/quicktime"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
            }}
          />
        </Row>
        <Row label={t('set.imageUrl')} stack>
          <div className="flex gap-2">
            <TextInput
              className="flex-1"
              placeholder="https://…"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            <Button
              variant="primary"
              disabled={!normalizeUrl(url)}
              onClick={() => {
                const u = normalizeUrl(url);
                if (u) setWp({ type: 'url', value: u });
              }}
            >
              {t('set.use')}
            </Button>
          </div>
        </Row>
      </Section>

      <Section title={t('set.effects')}>
        <ToggleRow k="adaptiveColor" label={t('studio.adaptive')} desc={t('studio.adaptiveHint')} />
        <ToggleRow k="wallpaperDaily" label={t('set.daily')} desc={t('set.daily.desc')} />
        <SliderRow
          k="wallpaperBlur"
          label={t('set.blur')}
          min={0}
          max={40}
          format={(v) => `${v}px`}
        />
        <SliderRow k="wallpaperDim" label={t('set.dim')} min={0} max={70} format={(v) => `${v}%`} />
        <ToggleRow k="focusBlur" label={t('set.focusBlur')} desc={t('set.focusBlur.desc')} />
      </Section>
    </>
  );
}

function Thumb({
  active,
  onClick,
  label,
  style,
  image,
  badge,
  children,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  style?: React.CSSProperties;
  image?: string;
  badge?: string;
  /** 缩略图里的实时预览（动态壁纸） */
  children?: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'group relative aspect-[16/10] overflow-hidden rounded-[12px] bg-gradient-to-br from-slate-400/40 to-slate-600/40 shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.1)] transition-transform active:scale-[0.97]',
        active && 'ring-[2.5px] ring-accent ring-offset-2 ring-offset-[var(--panel-solid)]',
      )}
      style={style}
    >
      {children}
      {image && (
        <img
          src={image}
          alt=""
          loading="lazy"
          className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
          onError={(e) => {
            // 图源不可达时隐藏破图，露出占位底色
            e.currentTarget.style.display = 'none';
          }}
        />
      )}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/50 to-transparent px-2 pb-1.5 pt-4 text-left text-[11.5px] font-medium text-white">
        {label}
      </span>
      {badge && (
        <span className="absolute right-1.5 top-1.5 rounded-full bg-black/35 px-1.5 py-0.5 text-[10px] text-white backdrop-blur">
          {badge}
        </span>
      )}
    </button>
  );
}

/* ───────────── 图标 ───────────── */

function IconsTab() {
  const size = useSettings((s) => s.iconSize);
  const radius = useSettings((s) => s.iconRadius);
  const [iconStyle, setIconStyle] = useSetting('iconStyle');
  const preview = [
    { name: 'GitHub', url: 'https://github.com' },
    { name: '哔哩哔哩', url: 'https://www.bilibili.com' },
    { name: 'Figma', url: 'https://www.figma.com' },
    { name: '知乎', url: 'https://www.zhihu.com' },
    { name: 'Spotify', url: 'https://open.spotify.com' },
  ];
  return (
    <>
      <Title desc={t('set.icons.desc')}>{t('set.tab.icons')}</Title>
      <div
        className="mb-6 flex h-[132px] items-center justify-center gap-5 rounded-[16px]"
        style={{
          background:
            'radial-gradient(at 20% 20%, #3f5efb, transparent 55%), radial-gradient(at 85% 80%, #8e2de2, transparent 55%), #1a1446',
        }}
      >
        {preview.map((p) => (
          <div key={p.url} className="flex flex-col items-center gap-1.5">
            <div
              style={{
                width: Math.min(size, 72),
                height: Math.min(size, 72),
                ['--radius' as string]: `${radius}%`,
              }}
              className="shadow-[0_6px_16px_-6px_rgb(0_0_0/0.4)]"
            >
              <SiteIcon
                name={p.name}
                url={p.url}
                icon={{ mode: 'auto' }}
                style={{ borderRadius: `${radius}%` }}
              />
            </div>
            <span className="text-on-wall text-[11px] text-white">{p.name}</span>
          </div>
        ))}
      </div>
      <Section title={t('set.icon')}>
        <Row label={t('set.iconStyle')} desc={t('set.iconStyle.desc')}>
          <Segmented
            value={iconStyle}
            onChange={setIconStyle}
            options={[
              { value: 'app', label: t('set.iconStyle.app') },
              { value: 'glyph', label: t('set.iconStyle.glyph') },
            ]}
          />
        </Row>
        <SliderRow
          k="iconSize"
          label={t('set.iconSize')}
          min={44}
          max={96}
          format={(v) => `${v}px`}
        />
        <SliderRow
          k="iconRadius"
          label={t('set.radius')}
          min={0}
          max={50}
          format={(v) => `${v}%`}
        />
        <SliderRow
          k="iconOpacity"
          label={t('set.opacity')}
          min={30}
          max={100}
          format={(v) => `${v}%`}
        />
        <ToggleRow k="showLabels" label={t('set.showLabels')} />
      </Section>
      <Section title={t('set.grid')}>
        <SliderRow k="iconGap" label={t('set.gap')} min={18} max={64} format={(v) => `${v}px`} />
        <SliderRow k="maxCols" label={t('set.maxCols')} min={4} max={18} />
        <ToggleRow k="showAddTile" label={t('set.showAdd')} desc={t('set.showAdd.desc')} />
      </Section>
    </>
  );
}

/* ───────────── 时钟 ───────────── */

function ClockTab() {
  return (
    <>
      <Title desc={t('set.clock.desc')}>{t('set.tab.clock')}</Title>
      <Section>
        <ToggleRow k="clockShow" label={t('set.clockShow')} />
        <ToggleRow k="clock12h" label={t('set.clock12h')} />
        <ToggleRow k="clockSeconds" label={t('set.clockSeconds')} />
        <ToggleRow k="clockDate" label={t('set.clockDate')} />
        <ToggleRow k="clockLunar" label={t('set.clockLunar')} desc={t('set.clockLunar.desc')} />
        <SliderRow
          k="clockSize"
          label={t('set.clockSize')}
          min={40}
          max={140}
          format={(v) => `${v}px`}
        />
      </Section>
    </>
  );
}

/* ───────────── 搜索 ───────────── */

function SearchTab() {
  const engines = useEngines();
  const [engine, setEngine] = useSetting('engine');
  const [custom, setCustom] = useSetting('customEngines');
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const valid = name.trim() && url.includes('%s') && normalizeUrl(url);

  return (
    <>
      <Title desc={t('set.search.desc')}>{t('set.tab.search')}</Title>
      <Section>
        <ToggleRow k="searchShow" label={t('set.searchShow')} />
        <ToggleRow k="suggest" label={t('set.suggest')} desc={t('set.suggest.desc')} />
        <ToggleRow k="searchHistory" label={t('set.history')} desc={t('set.history.desc')} />
        <ToggleRow k="searchNewTab" label={t('set.searchNewTab')} />
      </Section>
      <h4 className="mb-2 px-1 text-[12.5px] font-medium text-muted">{t('set.defaultEngine')}</h4>
      <div className="mb-6 grid grid-cols-3 gap-2">
        {engines.map((e) => (
          <div
            key={e.id}
            className={cn(
              'group flex h-12 items-center gap-2.5 rounded-[12px] bg-card px-3 shadow-[inset_0_0_0_0.5px_var(--panel-line)] transition-colors',
              e.id === engine && 'shadow-[inset_0_0_0_1.5px_var(--accent)]',
            )}
          >
            <button
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              onClick={() => setEngine(e.id)}
            >
              <EngineIcon engine={e} size={24} />
              <span className="truncate text-[13px]">{e.name}</span>
            </button>
            {e.custom && (
              <button
                aria-label={t('set.deleteEngine')}
                onClick={() => {
                  setCustom(custom.filter((c) => c.id !== e.id));
                  if (engine === e.id) setEngine(DEFAULT_SETTINGS.engine);
                }}
                className="hidden size-6 items-center justify-center rounded-md text-faint hover:bg-hover hover:text-[#ff453a] group-hover:flex"
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
        ))}
      </div>
      <Section title={t('set.addEngine')}>
        <Row label={t('set.engineFields')} desc={t('set.engineFields.desc')} stack>
          <div className="flex gap-2">
            <TextInput
              className="w-32"
              placeholder={t('site.name')}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <TextInput
              className="flex-1"
              placeholder="https://example.com/search?q=%s"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            <Button
              variant="primary"
              disabled={!valid}
              onClick={() => {
                const id = uid('e');
                setCustom([
                  ...custom,
                  { id, name: name.trim(), url: url.trim(), color: '#5856d6', custom: true },
                ]);
                setEngine(id);
                setName('');
                setUrl('');
              }}
            >
              <Plus size={14} /> {t('common.add')}
            </Button>
          </div>
        </Row>
      </Section>
    </>
  );
}

/* ───────────── 通用 ───────────── */

function GeneralTab() {
  const [language, setLanguage] = useSetting('language');
  const [tempUnit, setTempUnit] = useSetting('tempUnit');
  return (
    <>
      <Title>{t('set.tab.general')}</Title>
      <Section>
        <Row label={t('set.language')}>
          <Segmented
            value={language}
            onChange={setLanguage}
            options={[
              { value: 'auto', label: t('set.language.auto') },
              // 语言名用各自的文字，切错了也认得出怎么切回来
              { value: 'zh', label: '中文' },
              { value: 'en', label: 'English' },
            ]}
          />
        </Row>
        <Row label={t('set.tempUnit')}>
          <Segmented
            value={tempUnit}
            onChange={setTempUnit}
            options={[
              { value: 'c', label: '°C' },
              { value: 'f', label: '°F' },
            ]}
          />
        </Row>
        <ToggleRow k="openInNewTab" label={t('set.openNewTab')} desc={t('set.openNewTab.desc')} />
        <ToggleRow k="rememberGroup" label={t('set.rememberGroup')} />
        <ToggleRow k="wheelSwitch" label={t('set.wheel')} desc={t('set.wheel.desc')} />
        <ToggleRow k="weekStartsMonday" label={t('set.monday')} />
      </Section>
      <Section title={t('set.standby')}>
        <ToggleRow k="standbyAuto" label={t('set.standbyAuto')} desc={t('set.standbyAuto.desc')} />
        <SliderRow
          k="standbyMinutes"
          label={t('set.standbyMinutes')}
          min={1}
          max={60}
          format={(v) => t('set.minutes', { n: v })}
        />
        <Row label={t('set.standbyNow')}>
          <Button
            onClick={() => {
              useUI.getState().closeModal();
              setTimeout(() => useUI.getState().setStandby(true), 300);
            }}
          >
            {t('menu.standby')}
          </Button>
        </Row>
      </Section>
      <Section title={t('set.shortcuts')}>
        {[
          [t('key.focusSearch'), ['/']],
          [t('key.typeAnywhere'), [t('key.anyKey')]],
          [t('key.palette'), ['⌘/Ctrl', 'K']],
          [t('key.switchEngine'), ['Tab']],
          [t('key.switchGroup'), ['Alt', '↑ ↓']],
          [t('key.editHome'), ['Alt', 'E']],
          [t('key.openSettings'), ['Alt', ',']],
          [t('key.close'), ['Esc']],
          [t('key.undo'), ['⌘/Ctrl', 'Z']],
        ].map(([label, keys]) => (
          <Row key={label as string} label={label as string}>
            <div className="flex gap-1">
              {(keys as string[]).map((k) => (
                <Kbd key={k}>{k}</Kbd>
              ))}
            </div>
          </Row>
        ))}
      </Section>
    </>
  );
}

/* ───────────── 数据 ───────────── */

function DataTab() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const importData = async (f: File) => {
    const toast = useUI.getState().toast;
    try {
      // 先完整校验再写入：坏文件不会覆盖任何现有数据
      const entries = parseBackup(await f.text());
      writeBackup(entries);
      await Promise.all([
        useDesktop.persist.rehydrate(),
        useSettings.persist.rehydrate(),
        useData.persist.rehydrate(),
        useProjects.persist.rehydrate(),
      ]);
      toast(t('set.importOk'));
    } catch (e) {
      toast(e instanceof BackupError ? e.message : t('set.importFailed'));
    }
  };

  return (
    <>
      <Title desc={t('set.data.desc')}>{t('set.tab.data')}</Title>
      <Section title={t('set.import')}>
        <Row label={t('set.importBookmarks')} desc={t('set.importBookmarks.desc')}>
          <Button onClick={() => useUI.getState().openModal({ type: 'import' })}>
            <BookMarked size={14} /> {t('menu.importBookmarks')}
          </Button>
        </Row>
        <Row label={t('set.migrate')} desc={t('set.migrate.desc')}>
          <Button onClick={() => useUI.getState().openModal({ type: 'migrate' })}>
            <ArrowRightLeft size={14} /> {t('menu.migrate')}
          </Button>
        </Row>
      </Section>
      <CloudSection />
      <Section title={t('set.backup')}>
        <Row label={t('set.export')} desc={t('set.export.desc')}>
          <Button onClick={exportBackup}>
            <Download size={14} /> {t('set.exportBtn')}
          </Button>
        </Row>
        <Row label={t('set.restore')} desc={t('set.restore.desc')}>
          <Button onClick={() => fileRef.current?.click()}>
            <Upload size={14} /> {t('set.import')}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void importData(f);
              e.target.value = '';
            }}
          />
        </Row>
      </Section>
      <Section title={t('set.reset')}>
        <Row label={t('set.resetLayout')} desc={t('set.resetLayout.desc')}>
          <Button
            onClick={() => {
              useDesktop.getState().reset();
              useUI.getState().toast(t('set.layoutReset'), {
                label: t('common.undo'),
                run: () => useDesktop.getState().undo(),
              });
            }}
          >
            <RotateCcw size={14} /> {t('common.reset')}
          </Button>
        </Row>
        <Row label={t('set.resetSettings')} desc={t('set.resetSettings.desc')}>
          <Button onClick={() => useSettings.getState().reset()}>
            <RotateCcw size={14} /> {t('common.reset')}
          </Button>
        </Row>
        <Row label={t('set.clearAll')} desc={t('set.clearAll.desc')}>
          {confirmReset ? (
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setConfirmReset(false)}>
                {t('common.cancel')}
              </Button>
              <Button
                variant="danger"
                onClick={async () => {
                  await clearAllData();
                  location.reload();
                }}
              >
                {t('set.confirmClear')}
              </Button>
            </div>
          ) : (
            <Button variant="danger" onClick={() => setConfirmReset(true)}>
              <Trash2 size={14} /> {t('set.clear')}
            </Button>
          )}
        </Row>
      </Section>
    </>
  );
}

function CloudSection() {
  const enabled = useCloud((s) => s.enabled);
  const busy = useCloud((s) => s.busy);
  const error = useCloud((s) => s.error);
  const syncedAt = useCloud((s) => Math.max(0, ...Object.values(s.syncedAt)));
  const available = cloudAvailable();

  const status = !available
    ? t('set.cloud.unavailable')
    : !enabled
      ? t('set.cloud.desc')
      : error
        ? error
        : busy
          ? t('set.cloud.syncing')
          : syncedAt
            ? t('set.cloud.last', { time: new Date(syncedAt).toLocaleString(locale()) })
            : t('set.cloud.on');

  return (
    <Section title={t('set.sync')}>
      <Row label={t('set.cloud')} desc={status}>
        <Switch
          checked={enabled}
          label={t('set.cloud')}
          onChange={(on) => {
            if (!available) return;
            void setCloudSync(on).then(() =>
              useUI.getState().toast(t(on ? 'set.cloud.enabled' : 'set.cloud.disabled')),
            );
          }}
        />
      </Row>
      {enabled && (
        <Row label={t('set.cloud.now')} desc={t('set.cloud.now.desc')}>
          <Button disabled={busy} onClick={() => void syncNow()}>
            <RefreshCw size={14} className={cn(busy && 'animate-spin')} /> {t('set.cloud.btn')}
          </Button>
        </Row>
      )}
    </Section>
  );
}

/* ───────────── 关于 ───────────── */

function AboutTab() {
  return (
    <>
      <div className="flex flex-col items-center pb-6 pt-4 text-center">
        <img
          src={import.meta.env.BASE_URL + 'icon.svg'}
          alt=""
          className="mb-3 size-16 drop-shadow-lg"
        />
        <h3 className="text-[22px] font-semibold">{t('app.name')}</h3>
        <p className="mt-1 text-[13px] text-muted">{t('set.about.tagline', { v: '2.0' })}</p>
      </div>
      <Section>
        <Row label={t('tour.replay')}>
          <Button
            onClick={() => {
              useUI.getState().closeModal();
              setTimeout(() => useTour.getState().start(), 300);
            }}
          >
            {t('tour.replayBtn')}
          </Button>
        </Row>
      </Section>
      <Section title={t('set.privacy')}>
        <Row label={t('set.noAccount')} desc={t('set.noAccount.desc')}>
          <span />
        </Row>
        <Row label={t('set.thirdParty')} desc={t('set.thirdParty.desc')}>
          <span />
        </Row>
      </Section>
    </>
  );
}
