import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { Button, Segmented } from '@/components/ui/controls';
import type { PanelProps } from '../define';
import { GameOverlay, GameStat, useGameKeys, useSwipe, type Dir } from '../gameKit';
import { useWidgetConfig } from '../useWidgetConfig';
import { canTurn, COLS, newSnake, ROWS, snakeConfig, SPEED_KEYS, SPEEDS, step } from './data';
import { draw } from './draw';
import { t } from './messages';

type Phase = 'ready' | 'playing' | 'paused' | 'over';

export default function SnakePanel({ id }: PanelProps) {
  const [config, set] = useWidgetConfig(snakeConfig, id);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>('ready');
  const [score, setScore] = useState(0);
  const [record, setRecord] = useState(false);
  const [full, setFull] = useState(false);
  // 每帧都变的状态不进 React，只在得分和阶段变化时重新渲染
  const [world] = useState(() => {
    const snake = newSnake();
    return { prev: snake, cur: snake, queue: [] as Dir[], elapsed: 0 };
  });
  const interval = SPEEDS[config.speed];
  // 开局时的纪录，结束后用来判断是否刷新
  const bestBefore = useRef(config.best);

  useEffect(() => {
    const el = canvas.current!;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const paint = () =>
      draw(el, world.prev, world.cur, still ? 1 : Math.min(1, world.elapsed / interval));
    paint();
    const resize = new ResizeObserver(paint);
    resize.observe(el);
    if (phase !== 'playing') return () => resize.disconnect();

    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      // 卡顿或切回页面时最多补一步，不会瞬间冲出去
      world.elapsed += Math.min(now - last, interval);
      last = now;
      if (world.elapsed >= interval) {
        world.elapsed -= interval;
        const next = step(world.cur, world.queue.shift() ?? world.cur.dir);
        world.prev = world.cur;
        world.cur = next;
        if (next.score !== world.prev.score) {
          setScore(next.score);
          set((c) => (next.score > c.best ? { ...c, best: next.score } : c));
        }
        if (next.over) {
          world.elapsed = interval;
          paint();
          setFull(next.over === 'full');
          setRecord(next.score > bestBefore.current);
          setPhase('over');
          return;
        }
      }
      paint();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const pause = () => setPhase((p) => (p === 'playing' ? 'paused' : p));
    const onHide = () => document.hidden && pause();
    window.addEventListener('blur', pause);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener('blur', pause);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [phase, interval, world, set]);

  function focusBoard() {
    canvas.current?.parentElement?.focus({ preventScroll: true });
  }

  function start(dir?: Dir) {
    focusBoard();
    const snake = newSnake();
    world.prev = world.cur = snake;
    world.queue = dir && canTurn(snake.dir, dir) ? [dir] : [];
    world.elapsed = 0;
    bestBefore.current = config.best;
    setScore(0);
    setRecord(false);
    setFull(false);
    setPhase('playing');
  }

  function turn(dir: Dir) {
    if (phase === 'ready') return start(dir);
    if (phase !== 'playing') return;
    focusBoard();
    // 最多预存两次转向，连按拐角也不会丢
    const from = world.queue.at(-1) ?? world.cur.dir;
    if (world.queue.length < 2 && canTurn(from, dir)) world.queue.push(dir);
  }
  function toggle() {
    focusBoard();
    if (phase === 'playing') setPhase('paused');
    else if (phase === 'paused') setPhase('playing');
    else start();
  }
  useGameKeys(turn, toggle);
  const swipe = useSwipe(turn);

  return (
    <div className="scroll-thin flex min-h-0 flex-col gap-4 overflow-y-auto px-6 pb-6 max-sm:px-4">
      <div className="flex flex-wrap items-center gap-2 max-sm:grid max-sm:grid-cols-2">
        <GameStat kind="score" label={t('score')} value={score} />
        <GameStat kind="best" label={t('best')} value={Math.max(config.best, score)} />
        <div
          role="group"
          aria-label={t('speed')}
          className="ml-auto max-sm:ml-0 max-sm:col-span-2 max-sm:row-start-2"
        >
          <Segmented
            className="max-sm:w-full"
            value={config.speed}
            onChange={(speed) => {
              set((c) => ({ ...c, speed }));
              focusBoard();
            }}
            options={SPEED_KEYS.map((value) => ({ value, label: t(value) }))}
          />
        </div>
        {phase === 'playing' && (
          <Button
            className="max-sm:absolute max-sm:right-20 max-sm:top-5"
            size="sm"
            onClick={toggle}
          >
            <Pause size={13} aria-hidden />
            {t('pause')}
          </Button>
        )}
      </div>
      <div
        {...swipe}
        role="img"
        aria-label={t('board')}
        tabIndex={0}
        data-autofocus
        data-game="snake"
        data-phase={phase}
        className="relative mx-auto w-full max-w-[max(250px,calc(125vh-325px))] shrink-0 touch-none select-none overflow-hidden rounded-[16px] outline-none ring-2 ring-[#7fb552]"
        style={{ aspectRatio: `${COLS} / ${ROWS}` }}
      >
        <canvas ref={canvas} className="block size-full" />
        {phase === 'ready' && (
          <GameOverlay title={t('ready')} detail={t('readyDetail')}>
            <Button variant="primary" onClick={() => start()}>
              <Play size={14} aria-hidden />
              {t('start')}
            </Button>
          </GameOverlay>
        )}
        {phase === 'paused' && (
          <GameOverlay title={t('paused')} detail={t('pausedDetail')}>
            <Button variant="primary" onClick={toggle}>
              <Play size={14} aria-hidden />
              {t('resume')}
            </Button>
          </GameOverlay>
        )}
        {phase === 'over' && (
          <GameOverlay
            title={t(full ? 'full' : 'over')}
            detail={t(record ? 'record' : 'overDetail', { n: score })}
          >
            <Button variant="primary" onClick={() => start()}>
              {t('again')}
            </Button>
          </GameOverlay>
        )}
      </div>
      <p className="text-center text-[12px] text-faint">{t('hint')}</p>
    </div>
  );
}
