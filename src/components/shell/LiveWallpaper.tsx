/**
 * 动态壁纸（按需加载）。
 *
 * 性能原则：新标签页一开一整天，壁纸必须几乎不耗电。
 *  - 流光 / 极光：纯 CSS，只动 transform / opacity，交给合成器，主线程零开销；
 *  - 星空 / 飘雪：canvas，帧率上限 30、像素比上限 1.5；标签页在后台时 rAF 自动暂停；
 *  - 系统开启「减少动态效果」时只画静止的一帧。
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import { liveById, type LiveId } from '@/data/wallpapers';

export default function LiveWallpaper({ id }: { id: LiveId }) {
  const base = liveById(id).base;
  return (
    // containerType：内部尺寸按容器（而非视口）计算，同一组件也能当设置里的缩略图
    <div
      className="absolute inset-0 overflow-hidden"
      style={{ background: base, containerType: 'size' }}
    >
      {id === 'flow' && <Flow />}
      {id === 'aurora' && <Aurora />}
      {id === 'stars' && <Stars />}
      {id === 'snow' && <Snow />}
    </div>
  );
}

/* ───────── 流光：几团大色块缓慢漂移、融合 ───────── */

const BLOBS: Array<{ color: string; size: number; x: number; y: number; anim: string }> = [
  { color: '#3f5efb', size: 62, x: -8, y: -10, anim: 'lt-drift-a 26s' },
  { color: '#8e2de2', size: 58, x: 52, y: 40, anim: 'lt-drift-b 32s' },
  { color: '#00c6ff', size: 46, x: 60, y: -14, anim: 'lt-drift-c 29s' },
  { color: '#fc466b', size: 40, x: 8, y: 58, anim: 'lt-drift-a 36s reverse' },
];

function Flow() {
  return (
    <>
      {BLOBS.map((b, i) => (
        <div
          key={i}
          className="live-anim absolute rounded-full opacity-70 will-change-transform"
          style={{
            width: `${b.size}cqmax`,
            height: `${b.size}cqmax`,
            left: `${b.x}%`,
            top: `${b.y}%`,
            background: `radial-gradient(circle, ${b.color} 0%, transparent 65%)`,
            filter: 'blur(min(40px, 4cqmax))',
            animation: `${b.anim} ease-in-out infinite alternate`,
          }}
        />
      ))}
      <div className="grain absolute inset-0" />
    </>
  );
}

/* ───────── 极光：几条斜向光带左右摆动、明暗呼吸 ───────── */

function Aurora() {
  const band = (style: CSSProperties) => (
    <div
      className="live-anim absolute left-[-30%] h-[60%] w-[160%] will-change-transform"
      style={{ filter: 'blur(min(48px, 5cqmax))', mixBlendMode: 'screen', ...style }}
    />
  );
  return (
    <>
      {band({
        top: '-6%',
        background:
          'linear-gradient(100deg, transparent 10%, rgb(34 211 160 / 0.55) 35%, rgb(56 189 248 / 0.35) 55%, transparent 80%)',
        animation: 'lt-aurora 18s ease-in-out infinite alternate',
      })}
      {band({
        top: '8%',
        background:
          'linear-gradient(95deg, transparent 20%, rgb(167 139 250 / 0.45) 45%, rgb(52 211 153 / 0.35) 65%, transparent 90%)',
        animation: 'lt-aurora 24s ease-in-out -6s infinite alternate-reverse',
      })}
      {band({
        top: '20%',
        background:
          'linear-gradient(105deg, transparent 25%, rgb(45 212 191 / 0.3) 50%, transparent 75%)',
        animation: 'lt-aurora 30s ease-in-out -12s infinite alternate',
      })}
      <Stars sparse />
    </>
  );
}

/* ───────── canvas 循环 ───────── */

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void;

function useCanvas(setup: (w: number, h: number) => Draw, fps = 30) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let draw: Draw = () => {};
    let w = 0;
    let h = 0;
    const resize = () => {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw = setup(w, h);
      if (still) draw(ctx, w, h, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    if (still) return () => ro.disconnect();

    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (t - last < 1000 / fps - 1) return; // 帧率上限
      last = t;
      draw(ctx, w, h, t / 1000);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [setup, fps]);
  return ref;
}

/* ───────── 星空：闪烁的星星 + 偶尔一颗流星 ───────── */

function Stars({ sparse = false }: { sparse?: boolean }) {
  // 星星闪烁很慢，20fps 足够流畅
  const ref = useCanvas(sparse ? setupSparse : setupStars, 20);
  return <canvas ref={ref} className="absolute inset-0 size-full" />;
}

const setupSparse = (w: number, h: number) => starField(w, h, 9000, false);
const setupStars = (w: number, h: number) => starField(w, h, 2600, true);

function starField(w: number, h: number, density: number, meteors: boolean): Draw {
  const stars = Array.from({ length: Math.round((w * h) / density) }, () => ({
    x: Math.random() * w,
    y: Math.random() * h * (meteors ? 1 : 0.6),
    r: Math.random() * 1.1 + 0.25,
    speed: Math.random() * 1.6 + 0.4,
    phase: Math.random() * Math.PI * 2,
  }));
  let meteor: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
  let nextMeteor = 3 + Math.random() * 5;

  return (ctx, cw, ch, t) => {
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = '#fff';
    for (const s of stars) {
      ctx.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
      // 绝大多数星星不到 1px：画方块和画圆肉眼无差别，但快得多
      if (s.r < 0.9) ctx.fillRect(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
      else {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    if (!meteors) return;
    if (!meteor && t > nextMeteor) {
      meteor = {
        x: Math.random() * cw * 0.7 + cw * 0.2,
        y: Math.random() * ch * 0.3,
        vx: -(380 + Math.random() * 200),
        vy: 160 + Math.random() * 120,
        life: 0,
      };
    }
    if (meteor) {
      meteor.life += 1 / 20;
      meteor.x += meteor.vx / 20;
      meteor.y += meteor.vy / 20;
      const tail = 0.18;
      const grad = ctx.createLinearGradient(
        meteor.x,
        meteor.y,
        meteor.x - meteor.vx * tail,
        meteor.y - meteor.vy * tail,
      );
      const fade = Math.max(0, 1 - meteor.life / 1.2);
      grad.addColorStop(0, `rgb(255 255 255 / ${fade})`);
      grad.addColorStop(1, 'rgb(255 255 255 / 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(meteor.x, meteor.y);
      ctx.lineTo(meteor.x - meteor.vx * tail, meteor.y - meteor.vy * tail);
      ctx.stroke();
      if (fade <= 0) {
        meteor = null;
        nextMeteor = t + 4 + Math.random() * 8;
      }
    }
  };
}

/* ───────── 飘雪：大小不一的雪花，近大远小、左右摇摆 ───────── */

function Snow() {
  const ref = useCanvas(setupSnow);
  return <canvas ref={ref} className="absolute inset-0 size-full" />;
}

function setupSnow(w: number, h: number): Draw {
  const flakes = Array.from({ length: Math.round((w * h) / 7000) }, () => {
    const depth = Math.random();
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.8 + depth * 2.6,
      vy: 12 + depth * 40,
      sway: 6 + Math.random() * 18,
      phase: Math.random() * Math.PI * 2,
      a: 0.35 + depth * 0.6,
    };
  });
  return (ctx, cw, ch, t) => {
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = '#fff';
    for (const f of flakes) {
      f.y += f.vy / 30;
      if (f.y > ch + 4) {
        f.y = -4;
        f.x = Math.random() * cw;
      }
      const x = f.x + Math.sin(t * 0.8 + f.phase) * f.sway;
      ctx.globalAlpha = f.a;
      if (f.r < 1.4) ctx.fillRect(x - f.r, f.y - f.r, f.r * 2, f.r * 2);
      else {
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  };
}
