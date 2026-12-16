// 从 simple-icons 中抽取网站库/搜索引擎用到的品牌 logo，生成本地 TS 文件。
// 这样图标零网络请求、离线可用，也不依赖国内访问不稳定的 CDN。
// 用法：node scripts/gen-brand-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import * as icons from 'simple-icons';

const sources = ['src/data/sites.ts', 'src/lib/search.ts'];
const slugs = new Set();
for (const f of sources)
  for (const m of readFileSync(f, 'utf8').matchAll(/slug: '([a-z0-9]+)'/g)) slugs.add(m[1]);

const bySlug = new Map(
  Object.values(icons)
    .filter((i) => i && i.slug)
    .map((i) => [i.slug, i]),
);
const out = {};
const missing = [];
for (const s of [...slugs].sort()) {
  const icon = bySlug.get(s);
  if (icon) out[s] = icon.path;
  else missing.push(s);
}

writeFileSync(
  'src/data/brandIcons.ts',
  `// 自动生成，请勿手改：node scripts/gen-brand-icons.mjs\n// 图标来自 simple-icons（CC0-1.0），品牌商标归各自所有者。\nexport const BRAND_PATHS: Record<string, string> = ${JSON.stringify(out, null, 2)};\n`,
);
console.log(
  `brand icons: ${Object.keys(out).length} written, missing: ${missing.join(', ') || 'none'}`,
);
