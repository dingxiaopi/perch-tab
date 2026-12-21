import { describe, expect, it } from 'vitest';
import { seeded } from '../gameKit';
import { ambientConfig, gainOf, SOUNDS, toggleSound } from './data';
import { RATE, renderSound, SECONDS } from './synth';

const rms = (v: Float32Array) => Math.sqrt(v.reduce((s, x) => s + x * x, 0) / v.length);
/** 相邻采样的平均变化，粗略反映高频多少 */
const brightness = (v: Float32Array) => {
  let d = 0;
  for (let i = 1; i < v.length; i++) d += Math.abs(v[i]! - v[i - 1]!);
  return d / v.length / rms(v);
};

describe('ambient synth', () => {
  it.each(SOUNDS)('%s is loud enough, never clips, and loops smoothly', (sound) => {
    for (const ch of renderSound(sound, seeded(sound))) {
      expect(ch).toHaveLength(RATE * SECONDS);
      expect(ch.every(Number.isFinite)).toBe(true);
      expect(rms(ch)).toBeGreaterThan(0.06);
      expect(rms(ch)).toBeLessThan(0.16);
      expect(ch.reduce((m, v) => Math.max(m, Math.abs(v)), 0)).toBeLessThan(1);
      // 循环接缝处的跳变不能比平时更突兀
      let usual = 0;
      for (let i = 1; i < ch.length; i++) usual = Math.max(usual, Math.abs(ch[i]! - ch[i - 1]!));
      expect(Math.abs(ch[0]! - ch.at(-1)!)).toBeLessThanOrEqual(usual);
      // 接缝前后半秒的响度接近，不会每 12 秒听到一次忽大忽小
      const half = RATE / 2;
      const ratio = rms(ch.slice(0, half)) / rms(ch.slice(-half));
      if (sound !== 'waves' && sound !== 'night') expect(ratio).toBeGreaterThan(0.5);
      if (sound !== 'waves' && sound !== 'night') expect(ratio).toBeLessThan(2);
    }
  });

  it('gives each sound its own character', () => {
    const b = Object.fromEntries(
      SOUNDS.map((s) => [s, brightness(renderSound(s, seeded(s))[0])]),
    ) as Record<(typeof SOUNDS)[number], number>;
    expect(b.rain).toBeGreaterThan(b.waves);
    expect(b.waves).toBeGreaterThan(b.brown);
    expect(b.fire).toBeGreaterThan(b.brown);
  });
});

describe('ambient config', () => {
  it('toggles sounds and computes gain', () => {
    const c = toggleSound(ambientConfig.initial(), 'rain');
    expect(c.active).toEqual(['rain']);
    expect(toggleSound(c, 'rain').active).toEqual([]);
    expect(toggleSound(toggleSound(c, 'fire'), 'waves').active).toEqual(['rain', 'waves', 'fire']);
    expect(gainOf(c, 'fire')).toBe(0);
    expect(gainOf({ ...c, master: 0 }, 'rain')).toBe(0);
    expect(gainOf({ ...c, master: 100 }, 'rain')).toBeGreaterThan(gainOf(c, 'rain'));
  });

  it('repairs stored values', () => {
    expect(
      ambientConfig.read({ active: ['fire', 'x', 'fire'], volumes: { rain: 900, fire: 20 } }),
    ).toEqual({ active: ['fire'], volumes: { fire: 20 }, master: 60, follow: false });
  });
});
