import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { useWidgetConfig } from '../useWidgetConfig';
import { gameConfig, type Game } from './data';
import { t } from './messages';
import { tileColor } from './tiles';

const GLASS = 'linear-gradient(145deg, #7a4a2af0, #3d2117f5)';
const SAMPLE: Game = {
  cells: [2, 0, 4, 2, 8, 16, 4, 0, 32, 64, 128, 8, 2, 256, 512, 1024],
  score: 12340,
  best: 20480,
  won: false,
};

export default function Game2048Card({ id, cols, preview }: WidgetProps) {
  const [saved] = useWidgetConfig(gameConfig, id);
  const game = preview ? SAMPLE : saved;
  const started = game.cells.some(Boolean);
  // 还没玩过时用示例棋盘当封面，不显示分数
  const board = <MiniBoard cells={started ? game.cells : SAMPLE.cells} />;

  if (cols >= 4)
    return (
      <WidgetShell glass={GLASS} className="flex items-center gap-4 p-3.5">
        <div className="aspect-square h-full shrink-0">{board}</div>
        <div className="min-w-0 flex-1">
          <div className="font-display text-[32px] font-bold leading-none tracking-tight">2048</div>
          {started || game.best ? (
            <dl className="mt-2.5 grid grid-cols-2 gap-2">
              <Stat label={t('score')} value={game.score} />
              <Stat label={t('best')} value={game.best} />
            </dl>
          ) : (
            <p className="mt-2 line-clamp-2 text-[11.5px] text-[var(--w-muted)]">{t('desc')}</p>
          )}
          <div className="mt-2 text-[11px] text-[var(--w-muted)]">
            {t(started ? 'play' : 'start')}
          </div>
        </div>
      </WidgetShell>
    );
  return (
    <WidgetShell glass={GLASS} className="flex flex-col items-center gap-1.5 px-3 pb-3 pt-2">
      <div className="flex w-full items-baseline justify-between px-0.5">
        <span className="font-display text-[14px] font-bold">2048</span>
        <span className="truncate text-[11px] tabular-nums text-[var(--w-muted)]">
          {game.best ? `${t('best')} ${game.best}` : t('start')}
        </span>
      </div>
      <div className="aspect-square min-h-0 flex-1">{board}</div>
    </WidgetShell>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0 rounded-[10px] bg-[var(--w-field)] px-2 py-1">
      <dt className="text-[10px] text-[var(--w-muted)]">{label}</dt>
      <dd className="truncate text-[14px] font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function MiniBoard({ cells }: { cells: number[] }) {
  return (
    <div
      aria-hidden
      className="grid size-full grid-cols-4 grid-rows-4 gap-[3px] rounded-[10px] bg-black/20 p-[3px]"
    >
      {cells.map((v, i) => {
        const [bg, fg] = v ? tileColor(v) : ['rgb(255 255 255 / 0.12)', ''];
        return (
          <span
            key={i}
            className="grid min-h-0 min-w-0 place-items-center overflow-hidden rounded-[5px] font-display font-bold leading-none"
            style={{ background: bg, color: fg, fontSize: v >= 1000 ? 8 : v >= 100 ? 9.5 : 12 }}
          >
            {v || ''}
          </span>
        );
      })}
    </div>
  );
}
