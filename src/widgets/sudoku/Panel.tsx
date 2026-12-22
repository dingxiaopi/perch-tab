import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Eraser, Lightbulb, Pencil, RotateCcw, Undo2 } from 'lucide-react';
import { Button, Segmented } from '@/components/ui/controls';
import { ymd } from '@/lib/day';
import { timeLeft } from '@/lib/focus';
import { useNow } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import type { PanelProps } from '../define';
import { GameOverlay, GameStat, seeded, useGameClock } from '../gameKit';
import { useGameRestart } from '../useGameRestart';
import { useWidgetConfig } from '../useWidgetConfig';
import {
  conflictsOf,
  erase,
  gameConfig,
  hint,
  isGiven,
  isWon,
  LEVELS,
  PEERS,
  place,
  startGame,
  toggleNote,
  type Game,
  type Level,
} from './data';
import { generate } from './generate';
import { t } from './messages';

const NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
type Step = Pick<Game, 'cells' | 'notes'>;

export default function SudokuPanel({ id }: PanelProps) {
  const [game, set] = useWidgetConfig(gameConfig, id);
  const today = ymd(useNow(60_000));
  const won = isWon(game);
  const reset = useGameRestart(
    !won && (game.notes.some(Boolean) || game.cells.join('') !== game.puzzle),
  );
  const [cursor, setCursor] = useState(() => Math.max(0, game.puzzle.indexOf('0')));
  const [noting, setNoting] = useState(false);
  const [history, setHistory] = useState<Step[]>([]);
  const board = useRef<HTMLDivElement>(null);
  const clock = useGameClock(!!game.puzzle && !won, game.seconds, game.puzzle);
  const conflicts = useMemo(() => conflictsOf(game.cells), [game.cells]);
  const peers = useMemo(() => new Set(PEERS[cursor]), [cursor]);
  const selected = game.cells[cursor];

  function start(level: Level, day?: string) {
    const rng = day ? seeded('sudoku:' + day) : Math.random;
    const made = generate(level, rng);
    set((g) => startGame(made, level, g, day));
    setHistory([]);
    setNoting(false);
    setCursor(Math.max(0, made.puzzle.indexOf('0')));
  }
  const fresh = (level = game.level) => start(level);
  const daily = () => start('normal', today);

  function act(fn: (g: Game) => Game) {
    const now = { ...game, seconds: clock.read() };
    const next = fn(now);
    if (next === now) return;
    setHistory((h) => [...h.slice(-99), { cells: game.cells, notes: game.notes }]);
    set(next);
  }
  function undo() {
    const step = history.at(-1);
    if (!step || won) return;
    setHistory(history.slice(0, -1));
    set((g) => ({ ...g, ...step, seconds: clock.read() }));
  }
  const enter = (n: number) =>
    act((g) => (noting ? toggleNote(g, cursor, n) : place(g, cursor, n)));

  const read = clock.read;
  useEffect(() => {
    if (!game.puzzle) fresh();
    // 关闭面板时补存用时，下次接着计时
    return () =>
      set((g) => {
        const seconds = read();
        return g.puzzle && !isWon(g) && g.seconds !== seconds ? { ...g, seconds } : g;
      });
  }, []);

  function move(i: number) {
    setCursor(i);
    board.current?.querySelector<HTMLElement>(`[data-cell="${i}"]`)?.focus();
  }
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const [r, c] = [Math.floor(cursor / 9), cursor % 9];
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1] ?? /^[1-9]$/.exec(e.key)?.[0];
    if (digit) enter(Number(digit));
    else if (e.key === 'ArrowLeft') move(r * 9 + ((c + 8) % 9));
    else if (e.key === 'ArrowRight') move(r * 9 + ((c + 1) % 9));
    else if (e.key === 'ArrowUp') move(((r + 8) % 9) * 9 + c);
    else if (e.key === 'ArrowDown') move(((r + 1) % 9) * 9 + c);
    else if (['Backspace', 'Delete', '0'].includes(e.key)) act((g) => erase(g, cursor));
    else if (e.key.toLowerCase() === 'n') setNoting(!noting);
    else if (e.key.toLowerCase() === 'u') undo();
    else return;
    e.preventDefault();
  }

  return (
    <div className="scroll-thin flex min-h-0 flex-col gap-3.5 overflow-y-auto px-6 pb-6 max-[720px]:px-4 max-sm:gap-2.5">
      {reset.prompt ?? (
        <div className="flex flex-wrap items-center gap-2 max-[476px]:grid max-[476px]:grid-cols-2">
          <div className="max-[476px]:col-span-2" role="group" aria-label={t('level')}>
            <Segmented
              className="max-[476px]:w-full"
              value={game.level}
              onChange={(level) => level !== game.level && reset.request(() => fresh(level))}
              options={LEVELS.map((value) => ({ value, label: t(value) }))}
            />
          </div>
          <Button
            size="sm"
            aria-pressed={game.day === today}
            onClick={() => reset.request(daily)}
            disabled={game.day === today}
            className={cn(game.day === today && 'bg-accent-soft text-accent disabled:opacity-100')}
          >
            <CalendarDays size={13} aria-hidden />
            {t(game.lastDaily === today ? 'dailyDone' : 'daily')}
          </Button>
          <Button
            size="sm"
            className="min-[477px]:ml-auto"
            onClick={() => reset.request(() => fresh())}
          >
            <RotateCcw size={13} aria-hidden />
            {t('fresh')}
          </Button>
        </div>
      )}

      <div inert={reset.confirming} className="flex gap-5 max-[720px]:flex-col max-[720px]:gap-2.5">
        <div
          ref={board}
          role="group"
          aria-label={t('board')}
          data-game="sudoku"
          data-won={won}
          onKeyDown={onKeyDown}
          className="relative grid aspect-square w-full max-w-[clamp(252px,calc(100vh-230px),396px)] shrink-0 select-none grid-cols-9 overflow-hidden rounded-[14px] bg-panel-solid shadow-[0_0_0_2px_var(--sudoku-line)] [--sudoku-line:#8d86b5] max-[720px]:mx-auto dark:[--sudoku-line:#6d679a]"
        >
          {game.cells.map((n, i) => {
            const [r, c] = [Math.floor(i / 9), i % 9];
            const given = isGiven(game, i);
            const wrong = conflicts.has(i);
            const pos = { r: r + 1, c: c + 1, n };
            return (
              <button
                key={i}
                data-cell={i}
                data-autofocus={i === cursor ? '' : undefined}
                tabIndex={i === cursor ? 0 : -1}
                aria-label={t(!n ? 'empty' : given ? 'given' : wrong ? 'conflict' : 'filled', pos)}
                onFocus={() => setCursor(i)}
                onClick={() => setCursor(i)}
                className={cn(
                  'relative grid aspect-square place-items-center border-[color:var(--panel-line)] font-display text-[clamp(17px,5.4vw,22px)] leading-none outline-none',
                  c % 9 && (c % 3 ? 'border-l' : 'border-l-2 border-l-[color:var(--sudoku-line)]'),
                  r % 9 && (r % 3 ? 'border-t' : 'border-t-2 border-t-[color:var(--sudoku-line)]'),
                  given ? 'font-bold' : 'font-medium text-[#6a48e8] dark:text-[#b5a2ff]',
                  i === cursor
                    ? 'z-[1] bg-[#8064ec]/30 shadow-[inset_0_0_0_2px_#8064ec]'
                    : n && n === selected
                      ? 'bg-[#8064ec]/24'
                      : peers.has(i) && 'bg-[#8064ec]/8',
                  wrong && 'text-[#d93a3f]! dark:text-[#ff8a8a]!',
                )}
              >
                {n || (game.notes[i] ? <Notes mask={game.notes[i]!} /> : null)}
              </button>
            );
          })}
          {won && (
            <GameOverlay
              title={t('won')}
              detail={t(game.hints ? 'wonHints' : 'wonDetail', {
                time: timeLeft(game.seconds * 1000),
                n: game.hints,
              })}
            >
              <Button variant="primary" onClick={() => fresh()}>
                {t('again')}
              </Button>
            </GameOverlay>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3 max-sm:gap-2">
          <div className="grid grid-cols-3 gap-2 [&>*]:min-w-0 [&>*]:px-1">
            <GameStat
              kind="time"
              label={t('time')}
              value={timeLeft((won ? game.seconds : clock.seconds) * 1000)}
            />
            <GameStat
              kind="best"
              label={t('best')}
              value={
                game.best[game.level] === undefined ? '—' : timeLeft(game.best[game.level]! * 1000)
              }
            />
            <GameStat kind="wins" label={t('wins')} value={game.wins} />
          </div>
          <div className="grid grid-cols-3 gap-2 max-[720px]:grid-cols-9 max-[720px]:gap-1">
            {NUMBERS.map((n) => {
              const left = 9 - game.cells.filter((x) => x === n).length;
              return (
                <button
                  key={n}
                  disabled={won || left <= 0}
                  aria-label={t('number', { n, left: Math.max(0, left) })}
                  onClick={() => {
                    enter(n);
                    move(cursor);
                  }}
                  className="flex h-[54px] flex-col items-center justify-center rounded-[12px] bg-field font-display text-[21px] font-semibold leading-none transition hover:bg-hover active:scale-95 disabled:opacity-35 max-[720px]:h-11 max-[720px]:text-[19px]"
                >
                  {n}
                  <span className="mt-1 text-[10px] font-normal tabular-nums text-muted">
                    {Math.max(0, left)}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-2 max-[720px]:grid-cols-4 max-[360px]:grid-cols-2 max-[420px]:[&_svg]:hidden [&_button]:px-1 [&_svg]:shrink-0">
            <Button size="sm" disabled={!history.length || won} onClick={undo}>
              <Undo2 size={14} aria-hidden />
              {t('undo')}
            </Button>
            <Button size="sm" disabled={won} onClick={() => act((g) => erase(g, cursor))}>
              <Eraser size={14} aria-hidden />
              {t('erase')}
            </Button>
            <Button
              size="sm"
              aria-pressed={noting}
              onClick={() => {
                setNoting(!noting);
                move(cursor);
              }}
              className={cn(noting && 'bg-accent-soft text-accent')}
            >
              <Pencil size={14} aria-hidden />
              {t('notes')}
            </Button>
            <Button size="sm" disabled={won} onClick={() => act((g) => hint(g, cursor))}>
              <Lightbulb size={14} aria-hidden />
              {t('hint')}
            </Button>
          </div>
          <p className="text-[11.5px] leading-relaxed text-faint">{t('help')}</p>
        </div>
      </div>
    </div>
  );
}

function Notes({ mask }: { mask: number }) {
  return (
    <span
      aria-hidden
      className="grid size-full grid-cols-3 grid-rows-3 place-items-center p-[2px] font-sans text-[clamp(7px,2.2vw,9.5px)] font-medium text-muted"
    >
      {NUMBERS.map((n) => (
        <span key={n}>{mask & (1 << n) ? n : ''}</span>
      ))}
    </span>
  );
}
