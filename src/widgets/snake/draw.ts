import { COLS, ROWS, type Snake } from './data';

const center = (cell: number): [number, number] => [
  (cell % COLS) + 0.5,
  Math.floor(cell / COLS) + 0.5,
];
const mix = (a: [number, number], b: [number, number], k: number): [number, number] => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
];

/** 画一帧。k 是从 prev 走到 cur 的进度（0–1），用来让移动看起来连续 */
export function draw(canvas: HTMLCanvasElement, prev: Snake, cur: Snake, k: number) {
  const ctx = canvas.getContext('2d');
  const width = canvas.clientWidth;
  if (!ctx || !width) return;
  const ratio = window.devicePixelRatio || 1;
  const w = Math.round(width * ratio);
  const h = Math.round((w * ROWS) / COLS);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const u = w / COLS;
  ctx.setTransform(u, 0, 0, u, 0, 0);

  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      ctx.fillStyle = (x + y) % 2 ? '#b4dd7f' : '#bde58a';
      ctx.fillRect(x, y, 1.01, 1.01);
    }

  if (cur.food >= 0) {
    const [x, y] = center(cur.food);
    ctx.fillStyle = 'rgb(40 80 20 / 0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y + 0.33, 0.27, 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ec4b3f';
    ctx.beginPath();
    ctx.arc(x, y + 0.03, 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgb(255 255 255 / 0.55)';
    ctx.beginPath();
    ctx.arc(x - 0.11, y - 0.08, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3f7d2c';
    ctx.lineWidth = 0.09;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y - 0.26);
    ctx.quadraticCurveTo(x + 0.04, y - 0.42, x + 0.18, y - 0.44);
    ctx.stroke();
  }

  // 头从上一格滑到当前格，尾巴跟着收进来，中间的身体不动
  const moving = cur.body[0] !== prev.body[0];
  const grew = cur.body.length > prev.body.length;
  const points = cur.body.map(center);
  if (moving) {
    points[0] = mix(center(prev.body[0]!), points[0]!, k);
    if (!grew) points.push(mix(center(prev.body.at(-1)!), center(cur.body.at(-1)!), k));
  }
  const trace = (dy: number) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + dy) : ctx.moveTo(x, y + dy)));
    ctx.stroke();
  };
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = 0.74;
  ctx.strokeStyle = 'rgb(40 80 20 / 0.2)';
  trace(0.1);
  ctx.strokeStyle = cur.over === 'crash' ? '#7c8ba6' : '#3f6fe0';
  trace(0);

  const [hx, hy] = points[0]!;
  const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[cur.dir] as [
    number,
    number,
  ];
  for (const side of [-1, 1]) {
    const ex = hx + dx * 0.1 - dy * 0.19 * side;
    const ey = hy + dy * 0.1 + dx * 0.19 * side;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ex, ey, 0.145, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#152447';
    ctx.beginPath();
    ctx.arc(ex + dx * 0.05, ey + dy * 0.05, 0.075, 0, Math.PI * 2);
    ctx.fill();
  }
}
