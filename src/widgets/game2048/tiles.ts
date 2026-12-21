/** 数字块配色：随数值由浅到深，再到金色 */
const COLORS: Record<number, [bg: string, fg: string]> = {
  2: ['#f6ead9', '#6d5a45'],
  4: ['#f3dcb9', '#6d5a45'],
  8: ['#f5b377', '#5b2c0b'],
  16: ['#f4955f', '#4d1d05'],
  32: ['#e2603f', '#ffffff'],
  64: ['#cf4028', '#ffffff'],
  128: ['#f0cd62', '#56400a'],
  256: ['#eec445', '#513b05'],
  512: ['#ebbb2d', '#4b3602'],
  1024: ['#e6ae12', '#402e00'],
  2048: ['linear-gradient(135deg,#ffd75e,#f09a1a)', '#402400'],
};

export const tileColor = (value: number): [string, string] =>
  COLORS[value] ?? ['linear-gradient(135deg,#6b4fd8,#3a2a86)', '#ffffff'];
