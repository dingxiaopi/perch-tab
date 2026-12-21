import type { Sound } from './data';

/**
 * 声音合成。全部是纯计算，不用录音素材，也不联网。
 * 每种声音生成一段可以首尾相接的双声道循环。
 */
export const RATE = 32_000;
export const SECONDS = 12;
const LENGTH = RATE * SECONDS;
/** 循环衔接处的交叉淡化 */
const FADE = RATE / 2;
const TOTAL = LENGTH + FADE;
const TAU = Math.PI * 2;

type Rng = () => number;

/** 一阶低通的系数 */
const pole = (hz: number) => 1 - Math.exp((-TAU * hz) / RATE);

/** 棕噪音：低频为主的柔和噪声 */
function brown(out: Float32Array, gain: number, rng: Rng) {
  let y = 0;
  for (let i = 0; i < TOTAL; i++) {
    y = y * 0.996 + (rng() * 2 - 1) * 0.06;
    out[i]! += y * gain;
  }
}

/** 随机出现的短促声响：雨滴和柴火的噼啪 */
function bursts(
  channels: Float32Array[],
  perSecond: number,
  rng: Rng,
  make: () => { ms: number; gain: number; hz?: number },
) {
  const count = Math.round((TOTAL / RATE) * perSecond);
  for (let k = 0; k < count; k++) {
    const start = Math.floor(rng() * TOTAL);
    const pan = rng();
    const { ms, gain, hz } = make();
    const decay = Math.exp(-1 / ((ms / 1000) * RATE));
    const length = Math.min(TOTAL - start, Math.round((ms / 1000) * RATE * 6));
    let env = gain;
    for (let i = 0; i < length; i++) {
      // 开头 0.3 毫秒渐入，避免生硬的爆音
      const attack = Math.min(1, i / (RATE * 0.0003));
      const v = env * attack * (hz ? Math.sin((TAU * hz * i) / RATE) : rng() * 2 - 1);
      channels[0]![start + i]! += v * Math.sqrt(1 - pan);
      channels[1]![start + i]! += v * Math.sqrt(pan);
      env *= decay;
    }
  }
}

/** 以循环长度为周期的缓慢起伏，首尾天然一致。cycles 必须是整数 */
const sway = (i: number, cycles: number, phase: number) =>
  Math.sin((TAU * cycles * i) / LENGTH + phase);

const MAKERS: Record<Sound, (ch: Float32Array[], rng: Rng) => void> = {
  brown: (ch, rng) => ch.forEach((out) => brown(out, 1, rng)),

  rain: (ch, rng) => {
    const low = pole(900);
    const high = pole(6500);
    for (const out of ch) {
      let a = 0;
      let b = 0;
      for (let i = 0; i < TOTAL; i++) {
        const x = rng() * 2 - 1;
        a += (x - a) * low;
        b += (x - a - b) * high;
        out[i] = b * (0.5 + 0.06 * sway(i, 3, 1));
      }
      brown(out, 0.25, rng);
    }
    bursts(ch, 55, rng, () => ({
      ms: 2 + rng() * 5,
      gain: 0.15 + rng() ** 3 * 0.75,
      hz: 1400 + rng() * 3600,
    }));
  },

  waves: (ch, rng) => {
    ch.forEach((out, side) => {
      let a = 0;
      let b = 0;
      for (let i = 0; i < TOTAL; i++) {
        // 每 6 秒一浪：涨得快，退得慢
        const p = ((i / LENGTH) * 2 + side * 0.04) % 1;
        const swell = p < 0.35 ? Math.sin((p / 0.35) * (Math.PI / 2)) : ((1 - p) / 0.65) ** 1.6;
        const x = rng() * 2 - 1;
        // 浪越高，高频的浪花声越多
        a += (x - a) * (0.03 + 0.2 * swell * swell);
        b += (a - b) * 0.35;
        out[i] = b * (0.22 + 1.1 * swell);
      }
      brown(out, 0.35, rng);
    });
  },

  wind: (ch, rng) => {
    ch.forEach((out, side) => {
      const phase = side * 0.7;
      let low = 0;
      let band = 0;
      for (let i = 0; i < TOTAL; i++) {
        const gust = 0.5 + 0.28 * sway(i, 2, phase) + 0.16 * sway(i, 5, 1.3 + phase);
        const f = 2 * Math.sin((Math.PI * (240 + 620 * gust)) / RATE);
        const x = rng() * 2 - 1;
        low += f * band;
        band += f * (x - low - 0.32 * band);
        out[i] = band * (0.15 + gust * gust);
      }
      brown(out, 0.3, rng);
    });
  },

  fire: (ch, rng) => {
    ch.forEach((out) => {
      brown(out, 0.75, rng);
      for (let i = 0; i < TOTAL; i++) out[i]! *= 0.85 + 0.15 * sway(i, 7, 0.4);
    });
    bursts(ch, 16, rng, () => ({ ms: 0.8 + rng() * 3, gain: 0.1 + rng() ** 4 * 1.1 }));
    bursts(ch, 1.2, rng, () => ({ ms: 8 + rng() * 14, gain: 0.25 + rng() * 0.35 }));
  },

  night: (ch, rng) => {
    ch.forEach((out) => brown(out, 0.3, rng));
    // 三只蟋蟀，远近和音高不同。次数取整数，保证循环衔接
    for (const c of [
      { hz: 4300, chirps: 15, pan: 0.25, gain: 0.3, offset: 0.1 },
      { hz: 4650, chirps: 11, pan: 0.8, gain: 0.17, offset: 0.45 },
      { hz: 3900, chirps: 19, pan: 0.55, gain: 0.09, offset: 0.3 },
    ])
      for (let i = 0; i < TOTAL; i++) {
        const at = (((i / LENGTH) * c.chirps + c.offset) % 1) * (LENGTH / c.chirps);
        const pulse = at / (RATE * 0.034);
        if (pulse >= 4) continue;
        const env = Math.sin(Math.PI * (pulse % 1)) ** 2 * (pulse < 1 ? 0.6 : 1);
        const v = env * c.gain * Math.sin((TAU * c.hz * at) / RATE);
        ch[0]![i]! += v * Math.sqrt(1 - c.pan);
        ch[1]![i]! += v * Math.sqrt(c.pan);
      }
  },
};

/** 统一的平均响度，换声音时不会忽大忽小 */
const LOUDNESS = 0.11;

export function renderSound(sound: Sound, rng: Rng = Math.random): [Float32Array, Float32Array] {
  const raw = [new Float32Array(TOTAL), new Float32Array(TOTAL)];
  MAKERS[sound](raw, rng);
  const out = raw.map((ch) => {
    let mean = 0;
    for (const v of ch) mean += v / TOTAL;
    const loop = new Float32Array(LENGTH);
    for (let i = 0; i < LENGTH; i++) {
      const v = ch[i]! - mean;
      if (i >= FADE) loop[i] = v;
      else {
        // 结尾多生成的一段叠到开头，循环时听不出接缝
        const k = (i / FADE) * (Math.PI / 2);
        loop[i] = v * Math.sin(k) + (ch[LENGTH + i]! - mean) * Math.cos(k);
      }
    }
    return loop;
  });
  let sum = 0;
  for (const ch of out) for (const v of ch) sum += v * v;
  const scale = LOUDNESS / Math.sqrt(sum / (LENGTH * 2) || 1);
  // tanh 压住偶尔的尖峰，不产生削波杂音
  for (const ch of out) for (let i = 0; i < LENGTH; i++) ch[i] = Math.tanh(ch[i]! * scale);
  return out as [Float32Array, Float32Array];
}
