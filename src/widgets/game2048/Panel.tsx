import { useEffect, useState } from 'react';
import { RotateCcw, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/controls';
import { cn } from '@/lib/utils';
import type { PanelProps } from '../define';
import { GameOverlay, GameStat, useGameKeys, useSwipe, type Dir } from '../gameKit';
import { useWidgetConfig } from '../useWidgetConfig';
import {
  canMove,
  cellsOf,
  fromCells,
  gameConfig,
  GOAL,
  newTiles,
  slide,
  spawn,
  type Game,
} from './data';
import { t } from './messages';
import { tileColor } from './tiles';

const same = (a: number[], b: number[]) => a.every((v, i) => v === b[i]);

export default function Game2048Panel({ id }: PanelProps) {
  const [game, set] = useWidgetConfig(gameConfig, id);
  const [live, setLive] = useState(() => fromCells(game.cells));
  // 只能撤销刚走的一步
  const [last, setLast] = useState<Pick<Game, 'cells' | 'score' | 'won'>>();
  // 另一个标签页也在玩时，以存下来的棋盘为准
  const [synced, setSynced] = useState(game.cells);
  let tiles = live;
  if (synced !== game.cells) {
    setSynced(game.cells);
    if (!same(cellsOf(live), game.cells)) {
      tiles = fromCells(game.cells);
      setLive(tiles);
      setLast(undefined);
    }
  }

  const max = Math.max(...game.cells);
  const over = max > 0 && !canMove(game.cells);
  const win = max >= GOAL && !game.won;

  function restart() {
    const next = newTiles();
    setLive(next);
    setLast(undefined);
    set((g) => ({ cells: cellsOf(next), score: 0, best: g.best, won: false }));
  }
  function play(dir: Dir) {
    if (over || win) return;
    const result = slide(tiles, dir);
    if (!result.moved) return;
    const next = spawn(result.tiles);
    setLive(next);
    setLast({ cells: game.cells, score: game.score, won: game.won });
    set((g) => {
      const score = g.score + result.gained;
      return { ...g, cells: cellsOf(next), score, best: Math.max(g.best, score) };
    });
  }

  function undo() {
    if (!last) return;
    setLive(fromCells(last.cells));
    setLast(undefined);
    set((g) => ({ ...g, ...last }));
  }

  useGameKeys(play);
  const swipe = useSwipe(play);
  useEffect(() => {
    if (!max) restart();
    // 只在第一次打开、还没有棋局时自动开始
  }, []);

  return (
    <div className="flex flex-col gap-4 px-6 pb-6">
      <div className="flex items-center gap-2">
        <GameStat label={t('score')} value={game.score} />
        <GameStat label={t('best')} value={game.best} />
        <Button className="ml-auto" disabled={!last} onClick={undo}>
          <Undo2 size={14} aria-hidden />
          {t('undo')}
        </Button>
        <Button onClick={restart}>
          <RotateCcw size={14} aria-hidden />
          {t('restart')}
        </Button>
      </div>
      <div
        {...swipe}
        role="img"
        aria-label={t('board', { max, score: game.score })}
        tabIndex={0}
        data-autofocus
        data-game="2048"
        className="relative mx-auto aspect-square w-full max-w-[min(372px,calc(100vh-300px))] touch-none select-none rounded-[18px] bg-[#a8937f] p-[2%] outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
      >
        <div className="relative size-full">
          {game.cells.map((_, i) => (
            <div
              key={i}
              className="absolute size-1/4 p-[1.2%]"
              style={{ left: `${(i % 4) * 25}%`, top: `${Math.floor(i / 4) * 25}%` }}
            >
              <div className="size-full rounded-[10px] bg-[#c4b1a0]" />
            </div>
          ))}
          {tiles.map((x) => {
            const [bg, fg] = tileColor(x.value);
            return (
              <div
                key={x.id}
                className={cn(
                  'absolute left-0 top-0 size-1/4 p-[1.2%] transition-transform duration-100 ease-out motion-reduce:transition-none',
                  x.ghost ? 'z-0' : 'z-[1]',
                )}
                style={{
                  transform: `translate(${(x.cell % 4) * 100}%, ${Math.floor(x.cell / 4) * 100}%)`,
                }}
              >
                <div
                  // 合并后换 key，让弹一下的动画重新播放
                  key={x.value}
                  className={cn(
                    'grid size-full place-items-center rounded-[10px] font-display font-bold tracking-tight shadow-[inset_0_1px_0_rgb(255_255_255/0.25)]',
                    x.fresh && 'game-appear',
                    x.merged && 'game-pop',
                  )}
                  style={{
                    background: bg,
                    color: fg,
                    fontSize:
                      x.value >= 10000 ? 22 : x.value >= 1000 ? 27 : x.value >= 100 ? 33 : 38,
                  }}
                >
                  {x.value}
                </div>
              </div>
            );
          })}
        </div>
        {win ? (
          <GameOverlay title={t('win')} detail={t('winDetail')}>
            <Button variant="primary" onClick={() => set((g) => ({ ...g, won: true }))}>
              {t('keepGoing')}
            </Button>
          </GameOverlay>
        ) : (
          over && (
            <GameOverlay title={t('over')} detail={t('overDetail', { n: game.score })}>
              {last && <Button onClick={undo}>{t('undo')}</Button>}
              <Button variant="primary" onClick={restart}>
                {t('restart')}
              </Button>
            </GameOverlay>
          )
        )}
      </div>
      <p className="text-center text-[12px] text-faint">{t('hint')}</p>
    </div>
  );
}
