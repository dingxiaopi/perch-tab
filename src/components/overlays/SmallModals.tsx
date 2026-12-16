import { useLunarReady } from '@/lib/hooks';
import { useEffect, useState } from 'react';
import { Loader2, LocateFixed, MapPin, Pencil, Pin, Plus, Search, Trash2 } from 'lucide-react';
import { Button, ColorDots, Segmented, Switch, TextInput } from '@/components/ui/controls';
import { Modal } from '@/components/ui/Modal';
import { GROUP_ICON_NAMES } from '@/components/shell/groupIcons';
import { GroupIcon } from '@/components/shell/Sidebar';
import { daysUntil, fmtDate, nextOccurrence, ymd, type CountdownEvent } from '@/lib/date';
import { cn } from '@/lib/utils';
import { useData, type City } from '@/store/data';
import { useDesktop } from '@/store/desktop';
import { useUI, type ModalState } from '@/store/ui';
import { getLang, t } from '@/i18n';

/* ───────────── 分组 ───────────── */

const CITIES_ZH = ['北京', '上海', '广州', '深圳', '杭州', '成都', '南京', '武汉', '西安', '香港'];
const CITIES_EN = [
  'London',
  'New York',
  'San Francisco',
  'Tokyo',
  'Paris',
  'Berlin',
  'Sydney',
  'Singapore',
  'Toronto',
  'Seoul',
];

export function GroupEditor({ groupId }: { groupId?: string }) {
  const close = useUI((s) => s.closeModal);
  const group = useDesktop((s) => s.groups.find((g) => g.id === groupId));
  const [name, setName] = useState(group?.name ?? '');
  const [icon, setIcon] = useState(group?.icon ?? 'Star');

  const save = () => {
    const n = name.trim() || t('group.newName');
    if (group) useDesktop.getState().updateGroup(group.id, { name: n, icon });
    else useDesktop.getState().addGroup(n, icon);
    close();
  };

  return (
    <Modal onClose={close} title={t(group ? 'group.edit' : 'group.new')} width={440}>
      <div className="px-6 pb-2">
        <TextInput
          value={name}
          maxLength={8}
          placeholder={t('group.placeholder')}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && save()}
        />
        <div className="mt-4 grid grid-cols-8 gap-1.5">
          {GROUP_ICON_NAMES.map((n) => (
            <button
              key={n}
              onClick={() => setIcon(n)}
              className={cn(
                'flex aspect-square items-center justify-center rounded-[10px] text-fg transition-colors',
                icon === n ? 'bg-accent text-white' : 'bg-field hover:bg-hover',
              )}
              aria-label={n}
            >
              <GroupIcon name={n} size={18} />
            </button>
          ))}
        </div>
      </div>
      <div className="flex justify-end gap-2 px-6 pb-5 pt-4">
        <Button variant="ghost" onClick={close}>
          {t('common.cancel')}
        </Button>
        <Button variant="primary" onClick={save}>
          {t(group ? 'common.save' : 'common.create')}
        </Button>
      </div>
    </Modal>
  );
}

/* ───────────── 城市 ───────────── */

interface GeoResult {
  name: string;
  latitude: number;
  longitude: number;
  admin1?: string;
  country?: string;
}

export function CityPicker({ back }: { back?: ModalState }) {
  // 从天气详情进来的：选完 / 取消都回到详情
  const close = () => (back ? useUI.getState().openModal(back) : useUI.getState().closeModal());
  const current = useData((s) => s.city);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<GeoResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    const query = q.trim();
    if (!query) return setResults([]);
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=8&language=${getLang()}&format=json`,
          { signal: ctrl.signal },
        );
        const data = (await r.json()) as { results?: GeoResult[] };
        setResults(data.results ?? []);
      } catch {
        /* 忽略 */
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q]);

  const pick = (c: City) => {
    useData.getState().setCity(c);
    useUI.getState().toast(t('city.switched', { name: c.name }));
    close();
  };

  const locate = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        pick({ name: t('city.here'), lat: pos.coords.latitude, lon: pos.coords.longitude });
      },
      () => {
        setLocating(false);
        useUI.getState().toast(t('city.locateFailed'));
      },
      { timeout: 8000 },
    );
  };

  return (
    <Modal
      onClose={close}
      title={t('city.title')}
      subtitle={t('city.current', { name: current.name })}
      width={460}
    >
      <div className="px-6 pb-6">
        <div className="flex gap-2">
          <TextInput
            className="flex-1"
            leading={
              loading ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />
            }
            placeholder={t('city.placeholder')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <Button onClick={locate} disabled={locating}>
            {locating ? <Loader2 size={14} className="animate-spin" /> : <LocateFixed size={14} />}{' '}
            {t('city.locate')}
          </Button>
        </div>
        <ul className="mt-3 min-h-[120px]">
          {results.map((r) => (
            <li key={`${r.latitude},${r.longitude}`}>
              <button
                onClick={() =>
                  pick({ name: r.name, lat: r.latitude, lon: r.longitude, admin: r.admin1 })
                }
                className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left transition-colors hover:bg-hover"
              >
                <MapPin size={15} className="text-muted" />
                <span className="text-[14px] font-medium">{r.name}</span>
                <span className="truncate text-[12.5px] text-muted">
                  {[r.admin1, r.country].filter(Boolean).join(' · ')}
                </span>
              </button>
            </li>
          ))}
          {!results.length && (
            <li className="flex flex-wrap gap-2 pt-2">
              {(getLang() === 'zh' ? CITIES_ZH : CITIES_EN).map((c) => (
                <button
                  key={c}
                  onClick={() => setQ(c)}
                  className="h-8 rounded-full bg-field px-3.5 text-[13px] text-fg transition-colors hover:bg-hover"
                >
                  {c}
                </button>
              ))}
            </li>
          )}
        </ul>
      </div>
    </Modal>
  );
}

/* ───────────── 倒数日 ───────────── */

const CD_COLORS = [
  '#ff5a5f',
  '#ff8a3d',
  '#ffb547',
  '#2ec5a0',
  '#35b6ff',
  '#5b8cff',
  '#a56bff',
  '#ff6fa8',
];

export function CountdownManager({ editId }: { editId?: string }) {
  const close = useUI((s) => s.closeModal);
  useLunarReady();
  const list = useData((s) => s.countdowns);
  const [editing, setEditing] = useState<Partial<CountdownEvent> | null>(() =>
    editId ? (list.find((c) => c.id === editId) ?? null) : null,
  );

  const sorted = [...list].sort((a, b) => daysUntil(a) - daysUntil(b));

  return (
    <Modal
      onClose={close}
      title={t('countdown.title')}
      subtitle={t('countdown.subtitle')}
      width={520}
      headerExtra={
        !editing && (
          <Button
            size="sm"
            variant="primary"
            className="mr-2"
            onClick={() =>
              setEditing({
                title: '',
                date: ymd(new Date(Date.now() + 7 * 86400000)),
                calendar: 'solar',
                repeat: 'none',
                color: CD_COLORS[0],
              })
            }
          >
            <Plus size={14} /> {t('common.new')}
          </Button>
        )
      }
    >
      {editing ? (
        <CountdownForm
          value={editing}
          onCancel={() => setEditing(null)}
          onSaved={() => setEditing(null)}
        />
      ) : (
        <ul className="scroll-thin flex-1 overflow-y-auto px-4 pb-5">
          {sorted.map((ev) => {
            const d = daysUntil(ev);
            const date = nextOccurrence(ev);
            return (
              <li
                key={ev.id}
                className="group flex items-center gap-3 rounded-[14px] px-2 py-2 transition-colors hover:bg-hover"
              >
                <span
                  className="flex size-11 shrink-0 flex-col items-center justify-center rounded-[12px] text-white"
                  style={{ background: ev.color }}
                >
                  <span className="text-[15px] font-bold leading-none tabular-nums">
                    {Math.abs(d)}
                  </span>
                  <span className="mt-0.5 text-[9px] opacity-85">
                    {t(d >= 0 ? 'countdown.daysLater' : 'countdown.daysAgo')}
                  </span>
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[14px] font-medium">
                    {ev.title}
                    {ev.pinned && <Pin size={12} className="fill-current text-accent" />}
                  </div>
                  <div className="text-[12px] text-muted">
                    {fmtDate(date)}
                    {ev.calendar === 'lunar' && t('countdown.lunarTag')}
                    {ev.repeat === 'yearly' && t('countdown.yearlyTag')}
                  </div>
                </div>
                <div className="flex opacity-0 transition-opacity group-hover:opacity-100">
                  <IconBtn
                    label={t('countdown.pin')}
                    onClick={() => useData.getState().pinCountdown(ev.id)}
                  >
                    <Pin size={14} />
                  </IconBtn>
                  <IconBtn label={t('common.edit')} onClick={() => setEditing(ev)}>
                    <Pencil size={14} />
                  </IconBtn>
                  <IconBtn
                    label={t('common.delete')}
                    danger
                    onClick={() => useData.getState().removeCountdown(ev.id)}
                  >
                    <Trash2 size={14} />
                  </IconBtn>
                </div>
              </li>
            );
          })}
          {!sorted.length && (
            <p className="py-12 text-center text-[13px] text-muted">{t('countdown.empty')}</p>
          )}
        </ul>
      )}
    </Modal>
  );
}

function IconBtn({
  children,
  label,
  onClick,
  danger,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        'flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover',
        danger ? 'hover:text-[#ff453a]' : 'hover:text-fg',
      )}
    >
      {children}
    </button>
  );
}

function CountdownForm({
  value,
  onCancel,
  onSaved,
}: {
  value: Partial<CountdownEvent>;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [v, setV] = useState(value);
  const valid = !!v.title?.trim() && !!v.date;
  const save = () => {
    if (!valid) return;
    useData.getState().saveCountdown({
      id: v.id,
      title: v.title!.trim(),
      date: v.date!,
      calendar: v.calendar ?? 'solar',
      repeat: v.repeat ?? 'none',
      color: v.color ?? CD_COLORS[0]!,
      pinned: v.pinned,
    });
    onSaved();
  };
  return (
    <div className="px-6 pb-5">
      <div className="flex flex-col gap-4">
        <TextInput
          placeholder={t('countdown.namePlaceholder')}
          value={v.title ?? ''}
          onChange={(e) => setV({ ...v, title: e.target.value })}
        />
        <div className="flex items-center gap-3">
          <Segmented
            value={v.calendar ?? 'solar'}
            onChange={(calendar) => setV({ ...v, calendar })}
            options={[
              { value: 'solar', label: t('countdown.solar') },
              { value: 'lunar', label: t('countdown.lunar') },
            ]}
          />
          <input
            type="date"
            value={v.date ?? ''}
            onChange={(e) => setV({ ...v, date: e.target.value })}
            className="h-9 flex-1 rounded-[10px] bg-field px-3 text-[14px] text-fg outline-none"
          />
        </div>
        {v.calendar === 'lunar' && (
          <p className="-mt-2 text-[12px] text-muted">{t('countdown.lunarHint')}</p>
        )}
        <label className="flex items-center justify-between">
          <span className="text-[13.5px]">{t('countdown.yearly')}</span>
          <Switch
            checked={v.repeat === 'yearly'}
            onChange={(x) => setV({ ...v, repeat: x ? 'yearly' : 'none' })}
          />
        </label>
        <ColorDots
          value={v.color}
          colors={CD_COLORS}
          onChange={(color) => setV({ ...v, color })}
          custom={false}
        />
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          {t('common.back')}
        </Button>
        <Button variant="primary" disabled={!valid} onClick={save}>
          {t('common.save')}
        </Button>
      </div>
    </div>
  );
}
