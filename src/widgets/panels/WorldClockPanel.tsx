/** 世界时钟设置：添加 / 移除 / 排序城市。 */
import { useState } from 'react';
import { ArrowUp, Plus, Search, X } from 'lucide-react';
import { TextInput } from '@/components/ui/controls';
import { t } from '@/i18n';
import { useNow } from '@/lib/hooks';
import { ZONES, zoneName, zoneTime } from '@/lib/zones';
import { useData } from '@/store/data';
import { useSettings } from '@/store/settings';
import { diffLabel } from '../WorldClock';

const MAX = 8;

export default function WorldClockPanel() {
  const zones = useData((s) => s.zones);
  const setZones = useData((s) => s.setZones);
  const h12 = useSettings((s) => s.clock12h);
  const now = useNow(30_000);
  const [q, setQ] = useState('');

  const needle = q.trim().toLowerCase();
  const candidates = ZONES.filter(
    ([tz, zh, en]) =>
      !zones.includes(tz) &&
      (!needle || [tz, zh, en].some((v) => v.toLowerCase().includes(needle))),
  );

  return (
    <div className="grid gap-5 px-6 pb-6 sm:grid-cols-2">
      <section>
        <h4 className="mb-2 text-[12.5px] font-medium text-muted">
          {t('world.mine', { n: zones.length, max: MAX })}
        </h4>
        <ul className="space-y-1">
          {zones.map((tz, i) => (
            <li key={tz} className="group flex items-center gap-2 rounded-[10px] bg-card px-3 py-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14px] font-medium">{zoneName(tz)}</div>
                <div className="text-[11.5px] text-muted">{diffLabel(tz, now)}</div>
              </div>
              <span className="text-[15px] font-semibold tabular-nums">
                {zoneTime(tz, now, h12)}
              </span>
              <button
                aria-label={t('menu.moveUp')}
                disabled={i === 0}
                onClick={() => {
                  const next = zones.slice();
                  [next[i - 1], next[i]] = [next[i]!, next[i - 1]!];
                  setZones(next);
                }}
                className="flex size-7 items-center justify-center rounded-md text-faint hover:bg-hover hover:text-fg disabled:invisible"
              >
                <ArrowUp size={14} />
              </button>
              <button
                aria-label={t('common.delete')}
                onClick={() => setZones(zones.filter((z) => z !== tz))}
                className="flex size-7 items-center justify-center rounded-md text-faint hover:bg-[#ff453a]/10 hover:text-[#ff453a]"
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11.5px] text-faint">{t('world.hint')}</p>
      </section>
      <section className="flex min-h-0 flex-col">
        <TextInput
          leading={<Search size={14} />}
          placeholder={t('world.search')}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <ul className="scroll-thin mt-2 max-h-[46vh] overflow-y-auto">
          {candidates.map(([tz]) => (
            <li key={tz}>
              <button
                disabled={zones.length >= MAX}
                onClick={() => setZones([...zones, tz])}
                className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-left hover:bg-hover disabled:opacity-40"
              >
                <span className="flex-1 truncate text-[13.5px]">{zoneName(tz)}</span>
                <span className="text-[12px] text-muted tabular-nums">
                  {zoneTime(tz, now, h12)}
                </span>
                <Plus size={14} className="text-accent" />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
