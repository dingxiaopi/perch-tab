import { defineConfig } from '../define';

export const SOUNDS = ['rain', 'waves', 'wind', 'fire', 'night', 'brown'] as const;
export type Sound = (typeof SOUNDS)[number];

export interface AmbientConfig {
  /** 选中的声音，可以同时几种 */
  active: Sound[];
  /** 各声音的音量，0–100 */
  volumes: Partial<Record<Sound, number>>;
  master: number;
  /** 随番茄钟播放和停止 */
  follow: boolean;
}

export const VOLUME = 70;
const isVolume = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100;

export const ambientConfig = defineConfig<AmbientConfig>({
  kind: 'ambient',
  scope: 'shared',
  initial: () => ({ active: [], volumes: {}, master: 60, follow: false }),
  read: (raw) => {
    const c = raw as Partial<AmbientConfig> | null;
    if (!c || typeof c !== 'object' || !Array.isArray(c.active)) return null;
    const volumes: AmbientConfig['volumes'] = {};
    for (const s of SOUNDS) if (isVolume(c.volumes?.[s])) volumes[s] = c.volumes[s];
    return {
      active: SOUNDS.filter((s) => c.active!.includes(s)),
      volumes,
      master: isVolume(c.master) ? c.master : 60,
      follow: c.follow === true,
    };
  },
});

export const toggleSound = (c: AmbientConfig, sound: Sound): AmbientConfig => ({
  ...c,
  active: SOUNDS.filter((s) => (s === sound) !== c.active.includes(s)),
});

/** 某个声音的实际增益。人耳对响度不是线性的，所以用平方 */
export const gainOf = (c: AmbientConfig, sound: Sound) =>
  c.active.includes(sound) ? (((c.volumes[sound] ?? VOLUME) / 100) * (c.master / 100)) ** 2 * 4 : 0;
