import { Bomb, Flag } from 'lucide-react';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { useWidgetConfig } from '../useWidgetConfig';
import { gameConfig, LEVEL_KEYS, statusOf } from './data';
import { t } from './messages';
import { numberColor } from './colors';

const GLASS =
  'radial-gradient(ellipse at 0% 0%, #4c79c4d9, transparent 72%), linear-gradient(150deg, #2a4478f0, #16223ff5)';

/** 封面小棋盘：数字为已翻开，x 未翻开，f 旗，b 雷 */
const COVER = ['1', '1', 'x', 'x', '', '2', 'f', 'x', '', '2', 'b', '3', '', '1', '1', 'f'];

export default function MinesweeperCard({ id, cols, preview }: WidgetProps) {
  const [game] = useWidgetConfig(gameConfig, id);
  const best = preview ? { easy: 42, normal: 187 } : game.best;
  const resume = !preview && statusOf(game) === 'playing';
  const record = LEVEL_KEYS.find((k) => best[k] !== undefined);
  const cover = (
    <div
      aria-hidden
      className="grid size-full grid-cols-4 grid-rows-4 gap-[3px] rounded-[10px] bg-black/20 p-[3px]"
    >
      {COVER.map((c, i) => (
        <span
          key={i}
          className="grid min-h-0 min-w-0 place-items-center rounded-[5px] font-display text-[13px] font-bold leading-none"
          style={{
            background: c === 'x' || c === 'f' ? '#8fb4ec' : c === 'b' ? '#ef6a5b' : '#eef3fb',
            color: /\d/.test(c) ? numberColor(Number(c)) : '#1d2f52',
          }}
        >
          {c === 'f' ? (
            <Flag size={12} fill="#e5484d" stroke="#8f1f23" />
          ) : c === 'b' ? (
            <Bomb size={13} />
          ) : c === 'x' ? (
            ''
          ) : (
            c
          )}
        </span>
      ))}
    </div>
  );

  if (cols >= 4)
    return (
      <WidgetShell glass={GLASS} className="flex items-center gap-4 p-3.5">
        <div className="aspect-square h-full shrink-0">{cover}</div>
        <div className="min-w-0 flex-1">
          <div className="text-[19px] font-semibold">{t('name')}</div>
          <dl className="mt-1.5 space-y-0.5 text-[12px]">
            {LEVEL_KEYS.map((k) => (
              <div key={k} className="flex justify-between gap-2">
                <dt className="text-[var(--w-muted)]">{t(k)}</dt>
                <dd className="font-medium tabular-nums">
                  {best[k] === undefined ? '—' : t('seconds', { n: best[k] })}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-1.5 text-[11px] text-[var(--w-muted)]">
            {t(resume ? 'resume' : 'start')}
          </div>
        </div>
      </WidgetShell>
    );
  return (
    <WidgetShell glass={GLASS} className="flex flex-col items-center gap-1.5 px-3 pb-3 pt-2">
      <div className="flex w-full items-baseline justify-between gap-2 px-0.5">
        <span className="shrink-0 text-[12.5px] font-semibold">{t('name')}</span>
        <span className="truncate text-[11px] tabular-nums text-[var(--w-muted)]">
          {resume ? t('resume') : record ? t('seconds', { n: best[record]! }) : t('start')}
        </span>
      </div>
      <div className="aspect-square min-h-0 flex-1">{cover}</div>
    </WidgetShell>
  );
}
