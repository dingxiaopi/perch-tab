import { useEffect, useMemo, useRef, useState } from 'react';
import { Bomb, Flag, RotateCcw } from 'lucide-react';
import { Button, Segmented } from '@/components/ui/controls';
import { timeLeft } from '@/lib/focus';
import { cn } from '@/lib/utils';
import type { PanelProps } from '../define';
import { GameStat, useGameClock, useLongPress } from '../gameKit';
import { useGameRestart } from '../useGameRestart';
import { useWidgetConfig } from '../useWidgetConfig';
import { numberColor } from './colors';
import {
  countsOf,
  gameConfig,
  LEVEL_KEYS,
  LEVELS,
  newGame,
  reveal,
  statusOf,
  toggleFlag,
  type Game,
} from './data';
import { t } from './messages';

export default function MinesweeperPanel({ id }: PanelProps) {
  const [game, set] = useWidgetConfig(gameConfig, id);
  const status = statusOf(game);
  const { cols, rows, mines } = LEVELS[game.level];
  const counts = useMemo(() => countsOf(game.level, game.mines), [game.level, game.mines]);
  const open = useMemo(() => new Set(game.open), [game.open]);
  const flags = useMemo(() => new Set(game.flags), [game.flags]);
  const mineSet = useMemo(() => new Set(game.mines), [game.mines]);
  const [flagMode, setFlagMode] = useState(false);
  const [cursor, setCursor] = useState(0);
  const board = useRef<HTMLDivElement>(null);
  // 第一次翻开时才布雷，雷的位置就是这一局的标识
  const clock = useGameClock(status === 'playing', game.seconds, game.mines.join());
  const ended = status === 'won' || status === 'lost';

  const reset = useGameRestart(!ended && (game.open.length > 0 || game.flags.length > 0));
  const cellSize = cols > 14 ? 28 : cols > 9 ? 33 : 38;

  // 每次操作都把用时一起存下；关闭面板时再补存一次，下次接着计时
  const act = (fn: (g: Game) => Game) =>
    set((g) => {
      const next = fn(g.mines.length ? { ...g, seconds: clock.read() } : g);
      return next.open === g.open && next.flags === g.flags && next.hit === g.hit ? g : next;
    });
  const read = clock.read;
  useEffect(
    () => () => {
      set((g) => {
        const seconds = read();
        return statusOf(g) === 'playing' && g.seconds !== seconds ? { ...g, seconds } : g;
      });
    },
    [set, read],
  );

  function restart(level = game.level) {
    setCursor(0);
    setFlagMode(false);
    set((g) => newGame(level, g.best));
  }
  function move(i: number) {
    setCursor(i);
    board.current?.querySelector<HTMLElement>(`[data-cell="${i}"]`)?.focus();
  }
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const c = cursor % cols;
    const r = Math.floor(cursor / cols);
    if (e.key === 'ArrowLeft' && c > 0) move(cursor - 1);
    else if (e.key === 'ArrowRight' && c < cols - 1) move(cursor + 1);
    else if (e.key === 'ArrowUp' && r > 0) move(cursor - cols);
    else if (e.key === 'ArrowDown' && r < rows - 1) move(cursor + cols);
    else if (e.key.toLowerCase() === 'f') act((g) => toggleFlag(g, cursor));
    else if (!e.key.startsWith('Arrow')) return;
    e.preventDefault();
  }

  const hold = useLongPress((target) => {
    const i = target.closest<HTMLElement>('[data-cell]')?.dataset.cell;
    if (i) act((g) => toggleFlag(g, Number(i)));
  });

  return (
    <div className="scroll-thin flex min-h-0 flex-col gap-3.5 overflow-y-auto px-6 pb-6 max-sm:px-4">
      {reset.prompt ?? (
        <div className="flex flex-wrap items-center gap-2 max-[476px]:grid max-[476px]:grid-cols-2">
          <div className="max-[476px]:col-span-2" role="group" aria-label={t('level')}>
            <Segmented
              className="max-[476px]:w-full"
              value={game.level}
              onChange={(level) => level !== game.level && reset.request(() => restart(level))}
              options={LEVEL_KEYS.map((value) => ({ value, label: t(value) }))}
            />
          </div>
          <Button
            size="sm"
            aria-pressed={flagMode}
            onClick={() => setFlagMode(!flagMode)}
            className={cn(flagMode && 'bg-accent-soft text-accent')}
          >
            <Flag size={13} aria-hidden />
            {t('flagMode')}
          </Button>
          <Button
            size="sm"
            className="min-[477px]:ml-auto"
            onClick={() => reset.request(() => restart())}
          >
            <RotateCcw size={13} aria-hidden />
            {t('restart')}
          </Button>
        </div>
      )}
      <div
        className="mx-auto grid w-full grid-cols-3 items-center gap-2 [&>div]:min-w-0 [&>div]:px-1"
        style={{ maxWidth: cols * (cellSize + 3) + 7 }}
      >
        <GameStat kind="left" label={t('left')} value={mines - game.flags.length} />
        <GameStat
          kind="time"
          label={t('time')}
          value={timeLeft((ended ? game.seconds : clock.seconds) * 1000)}
        />
        <GameStat
          kind="best"
          label={t('best')}
          value={
            game.best[game.level] === undefined ? '—' : timeLeft(game.best[game.level]! * 1000)
          }
        />
        <div
          role="status"
          className="col-span-3 rounded-xl bg-card py-2 text-center text-[14px] font-semibold empty:hidden"
        >
          {status === 'won' && (
            <span className="text-[#1f9d57]">
              {t('won')} <span className="font-normal">{t('wonDetail', { n: game.seconds })}</span>
            </span>
          )}
          {status === 'lost' && <span className="text-[#d93a3f]">{t('lost')}</span>}
        </div>
      </div>
      <div inert={reset.confirming} className="scroll-thin shrink-0 overflow-x-auto">
        <div
          ref={board}
          role="group"
          aria-label={t('board')}
          data-game="minesweeper"
          data-status={status}
          onKeyDown={onKeyDown}
          {...hold.handlers}
          onContextMenu={(e) => e.preventDefault()}
          className="mx-auto grid w-full select-none [-webkit-touch-callout:none] gap-[3px] rounded-[14px] bg-[#5f86c4] p-[5px] dark:bg-[#24365a]"
          style={{
            maxWidth: cols * (cellSize + 3) + 7,
            minWidth: cols * 26 + 7,
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          }}
        >
          {counts.map((n, i) => {
            const isOpen = open.has(i);
            const flagged = flags.has(i);
            const bomb = status === 'lost' && mineSet.has(i) && !flagged;
            const wrong = status === 'lost' && flagged && !mineSet.has(i);
            const pos = { r: Math.floor(i / cols) + 1, c: (i % cols) + 1 };
            return (
              <button
                key={i}
                data-cell={i}
                data-autofocus={i === cursor ? '' : undefined}
                tabIndex={i === cursor ? 0 : -1}
                aria-label={
                  bomb
                    ? t('mine', pos)
                    : isOpen
                      ? t('opened', { ...pos, n })
                      : t(flagged ? 'flagged' : 'closed', pos)
                }
                onFocus={() => setCursor(i)}
                onClick={() => act((g) => (flagMode && !isOpen ? toggleFlag(g, i) : reveal(g, i)))}
                onContextMenu={() => !hold.isTouch() && act((g) => toggleFlag(g, i))}
                className={cn(
                  'grid aspect-square w-full place-items-center rounded-[6px] font-display font-bold leading-none outline-none focus-visible:ring-2 focus-visible:ring-[#ffb020]',
                  cols > 14 ? 'text-[15px]' : 'text-[18px]',
                  bomb
                    ? i === game.hit
                      ? 'bg-[#e5484d] text-white'
                      : 'bg-[#f3b4ae] text-[#5d1a1a]'
                    : isOpen
                      ? 'bg-[#f2f6fc]'
                      : 'bg-[#a9c6f2] shadow-[inset_0_1.5px_0_rgb(255_255_255/0.55),inset_0_-2px_0_rgb(32_66_120/0.22)]',
                  !isOpen && !ended && 'hover:brightness-110 active:scale-95 active:brightness-95',
                  wrong && 'opacity-60',
                )}
                style={isOpen && n ? { color: numberColor(n) } : undefined}
              >
                {bomb ? (
                  <Bomb size={16} aria-hidden />
                ) : flagged ? (
                  <Flag size={15} fill="#e5484d" stroke="#8f1f23" aria-hidden />
                ) : isOpen && n ? (
                  n
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
      <p className="text-center text-[12px] text-faint">{t('hint')}</p>
    </div>
  );
}
