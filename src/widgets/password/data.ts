import { create } from 'zustand';
import { defineConfig } from '../define';

export interface PasswordConfig {
  length: number;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
  /** 排除易混淆字符 */
  easy: boolean;
}
export const MIN = 8;
export const MAX = 64;
const initial = (): PasswordConfig => ({
  length: 16,
  upper: true,
  digits: true,
  symbols: true,
  easy: true,
});

/** 只存选项，密码本身不写入任何存储 */
export const passwordConfig = defineConfig<PasswordConfig>({
  kind: 'password',
  scope: 'shared',
  initial,
  read: (raw) => {
    const x = raw as Partial<PasswordConfig> | null;
    if (!x || typeof x !== 'object' || !Number.isFinite(x.length)) return null;
    const flag = (key: 'upper' | 'digits' | 'symbols' | 'easy') =>
      typeof x[key] === 'boolean' ? x[key] : true;
    return {
      length: Math.min(MAX, Math.max(MIN, Math.round(x.length!))),
      upper: flag('upper'),
      digits: flag('digits'),
      symbols: flag('symbols'),
      easy: flag('easy'),
    };
  },
});

export function charsets(c: PasswordConfig): string[] {
  const sets = ['abcdefghijklmnopqrstuvwxyz'];
  if (c.upper) sets.push('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  if (c.digits) sets.push('0123456789');
  if (c.symbols) sets.push('!@#$%^&*-_=+?');
  return c.easy ? sets.map((x) => x.replace(/[0O1lI]/g, '')) : sets;
}

/** 0 至 max - 1 的均匀随机整数。直接取余会让前面的字符更常出现 */
function randomInt(max: number): number {
  const limit = Math.floor(2 ** 32 / max) * max;
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer);
  while (buffer[0]! >= limit);
  return buffer[0]! % max;
}

/** 每种勾选的字符至少出现一次。不满足时整串重来，保持均匀 */
export function generate(config: PasswordConfig): string {
  const sets = charsets(config);
  const all = sets.join('');
  for (;;) {
    const password = Array.from({ length: config.length }, () => all[randomInt(all.length)]).join(
      '',
    );
    if (sets.every((set) => [...password].some((ch) => set.includes(ch)))) return password;
  }
}

export function strength(c: PasswordConfig): 'weak' | 'fair' | 'strong' {
  const bits = c.length * Math.log2(charsets(c).join('').length);
  return bits < 50 ? 'weak' : bits < 75 ? 'fair' : 'strong';
}

/** 卡片和详情显示同一个，只在内存里 */
export const usePassword = create<{ value: string; key: string }>()(() => ({ value: '', key: '' }));
export const renew = (config: PasswordConfig) =>
  usePassword.setState({ value: generate(config), key: JSON.stringify(config) });
