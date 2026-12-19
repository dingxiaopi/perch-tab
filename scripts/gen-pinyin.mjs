// 生成拼音搜索用的字表（GB2312 的 6763 个常用汉字，含多音字）。
// 用法：npm i --no-save pinyin-pro && node scripts/gen-pinyin.mjs
// 已经装在别处时：PINYIN_PRO=/path/to/pinyin-pro node scripts/gen-pinyin.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { pinyin } = require(process.env.PINYIN_PRO ?? 'pinyin-pro');

const decoder = new globalThis.TextDecoder('gb2312');
const table = new Map();
let count = 0;
for (let hi = 0xb0; hi <= 0xf7; hi++)
  for (let lo = 0xa1; lo <= 0xfe; lo++) {
    const ch = decoder.decode(new Uint8Array([hi, lo]));
    if (!/^[\u4e00-\u9fa5]$/.test(ch)) continue;
    count++;
    for (const s of new Set(
      pinyin(ch, { toneType: 'none', type: 'array', multiple: true, v: true }),
    ))
      if (/^[a-z]+$/.test(s)) table.set(s, (table.get(s) ?? '') + ch);
  }

const out = Object.fromEntries([...table].sort(([a], [b]) => (a < b ? -1 : 1)));
writeFileSync(
  'src/data/pinyin.ts',
  `// 自动生成，请勿手改：node scripts/gen-pinyin.mjs\n// 读音数据来自 pinyin-pro（MIT）。音节 → 读这个音的字，ü 写作 v。\nexport const PINYIN: Record<string, string> = ${JSON.stringify(out, null, 2)};\n`,
);
console.log(`pinyin: ${count} characters, ${table.size} syllables`);
