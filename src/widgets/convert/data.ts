import { create } from 'zustand';
import { getLang, locale } from '@/i18n';
import { defineConfig } from '../define';

/** 每个单位等于多少个基准单位 */
export const UNITS = {
  length: {
    mm: 0.001,
    cm: 0.01,
    m: 1,
    km: 1000,
    inch: 0.0254,
    ft: 0.3048,
    yd: 0.9144,
    mi: 1609.344,
    chi: 1 / 3,
    li: 500,
  },
  weight: {
    mg: 1e-6,
    g: 0.001,
    kg: 1,
    ton: 1000,
    oz: 0.028349523125,
    lb: 0.45359237,
    liang: 0.05,
    jin: 0.5,
  },
  // 温度有零点差，单独计算
  temperature: { c: 1, f: 1, k: 1 },
  area: {
    sqm: 1,
    sqkm: 1e6,
    ha: 1e4,
    mu: 2000 / 3,
    sqft: 0.09290304,
    acre: 4046.8564224,
  },
  volume: {
    ml: 0.001,
    l: 1,
    cum: 1000,
    floz: 0.0295735295625,
    cup: 0.2365882365,
    gal: 3.785411784,
  },
  speed: { kmh: 1 / 3.6, ms: 1, mph: 0.44704, kn: 1852 / 3600 },
  data: {
    b: 1,
    kb: 1e3,
    mb: 1e6,
    gb: 1e9,
    tb: 1e12,
    kib: 2 ** 10,
    mib: 2 ** 20,
    gib: 2 ** 30,
    tib: 2 ** 40,
  },
} as const satisfies Record<string, Record<string, number>>;

export type UnitType = keyof typeof UNITS;
export type Unit = { [K in UnitType]: keyof (typeof UNITS)[K] }[UnitType];
export const TYPES = Object.keys(UNITS) as UnitType[];
export const unitsOf = (type: UnitType) => Object.keys(UNITS[type]) as Unit[];

export interface ConvertConfig {
  type: UnitType;
  from: Unit;
  to: Unit;
}
export const DEFAULTS: Record<UnitType, [Unit, Unit]> = {
  length: ['inch', 'cm'],
  weight: ['lb', 'kg'],
  temperature: ['f', 'c'],
  area: getLang() === 'zh' ? ['mu', 'sqm'] : ['acre', 'sqm'],
  volume: ['gal', 'l'],
  speed: ['mph', 'kmh'],
  data: ['gib', 'gb'],
};
export const pairFor = (type: UnitType): ConvertConfig => ({
  type,
  from: DEFAULTS[type][0],
  to: DEFAULTS[type][1],
});

export const convertConfig = defineConfig<ConvertConfig>({
  kind: 'convert',
  scope: 'shared',
  initial: () => pairFor('length'),
  read: (raw) => {
    const x = raw as Partial<ConvertConfig> | null;
    if (!x || !TYPES.includes(x.type!)) return null;
    const units = unitsOf(x.type!);
    return units.includes(x.from!) && units.includes(x.to!)
      ? { type: x.type!, from: x.from!, to: x.to! }
      : pairFor(x.type!);
  },
});

const toCelsius = (v: number, unit: Unit) =>
  unit === 'f' ? ((v - 32) * 5) / 9 : unit === 'k' ? v - 273.15 : v;
const fromCelsius = (v: number, unit: Unit) =>
  unit === 'f' ? (v * 9) / 5 + 32 : unit === 'k' ? v + 273.15 : v;

export function convert(value: number, { type, from, to }: ConvertConfig): number {
  if (from === to) return value;
  if (type === 'temperature') return fromCelsius(toCelsius(value, from), to);
  const units = UNITS[type] as Record<string, number>;
  return (value * units[from]!) / units[to]!;
}

/** 输入为空或不是数字时返回 null */
export function readNumber(text: string): number | null {
  const clean = text.replace(/[,，\s]/g, '');
  const n = Number(clean);
  return clean && Number.isFinite(n) ? n : null;
}

export function formatNumber(n: number): string {
  if (n && (Math.abs(n) >= 1e15 || Math.abs(n) < 1e-6))
    return n.toExponential(5).replace(/\.?0+e/, 'e');
  // 去掉 0.1 + 0.2 这类误差
  return Number(n.toPrecision(12)).toLocaleString(locale(), {
    maximumFractionDigits: Math.abs(n) >= 1 ? 4 : 8,
  });
}

/** 卡片和详情共用输入，关闭页面后不保留 */
export const useValue = create<{ value: string }>()(() => ({ value: '1' }));
