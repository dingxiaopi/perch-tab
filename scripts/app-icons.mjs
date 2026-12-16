// App Store 图标：为网站库里的站点下载官方 App 图标，打包进插件（运行时零网络请求）。
//
//   node scripts/app-icons.mjs suggest   # 搜索 App Store，生成候选对照表（需人工核对）
//   node scripts/app-icons.mjs download  # 按对照表下载图标并生成 src/data/appIcons.local.json
//
// 对照表 scripts/app-store-ids.json：{ "站点名": { "id": App Store 应用 ID, "country": "cn" | "us" } | null }
// 搜索排名不可靠（例如搜 GitHub 第二个结果是 Claude），所以一律以对照表里核对过的 ID 为准。
// 注意：国内应用经常换活动版图标（双 11、周年庆、剧集宣传），下载后务必肉眼检查一遍，
// 带活动元素的先在对照表里置为 null（会退回品牌矢量 / 网站图标），等换回常规图标再下载。
// 图标版权与商标归各自所有者，仅用作网站快捷方式的识别标识。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const MAP = 'scripts/app-store-ids.json';
const OUT_DIR = 'src/public/app-icons';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 从 sites.ts 读出网站库：站点名、网址、英文名 */
function library() {
  const src = readFileSync('src/data/sites.ts', 'utf8');
  // 条目有单行和多行两种写法
  const sites = [...src.matchAll(/name: '([^']+)',\s+url: '([^']+)'/g)].map((m) => ({
    name: m[1],
    url: m[2],
  }));
  const en = Object.fromEntries(
    [...src.matchAll(/^\s+'?([^':\n]+?)'?: \[(?:'([^']*)'|null), /gm)].map((m) => [
      m[1],
      m[2] ?? null,
    ]),
  );
  return sites.map((s) => ({ ...s, en: en[s.name] ?? null }));
}

async function itunes(path, params) {
  const url = `https://itunes.apple.com/${path}?${new URLSearchParams(params)}`;
  let status = 0;
  for (let i = 0; i < 3; i++) {
    const res = await fetch(url);
    if (res.ok) return res.json();
    status = res.status;
    await sleep(3000 * (i + 1)); // 接口有频率限制（约 20 次/分钟）
  }
  throw new Error(`itunes ${status} ${url}`);
}

async function suggest() {
  const map = existsSync(MAP) ? JSON.parse(readFileSync(MAP, 'utf8')) : {};
  const rows = [];
  for (const s of library()) {
    if (s.name in map) continue;
    const host = new URL(s.url).hostname.replace(/^www\./, '');
    let pick = null;
    for (const [term, country] of [
      [s.name, 'cn'],
      [s.en ?? s.name, 'us'],
    ]) {
      const d = await itunes('search', { term, country, entity: 'software', limit: '5' });
      await sleep(3200);
      // 优先选开发者网址和站点同域的结果，其次选名字吻合的
      const r =
        d.results.find((x) => (x.sellerUrl ?? '').includes(host.split('.').slice(-2).join('.'))) ??
        d.results.find((x) =>
          x.trackName.toLowerCase().startsWith((s.en ?? s.name).toLowerCase()),
        ) ??
        d.results.find((x) => x.trackName.startsWith(s.name));
      if (r) {
        pick = { id: r.trackId, country, trackName: r.trackName, seller: r.sellerName };
        break;
      }
    }
    map[s.name] = pick;
    rows.push([s.name, pick ? `${pick.trackName} — ${pick.seller} (${pick.country})` : '—']);
  }
  writeFileSync(MAP, JSON.stringify(map, null, 2) + '\n');
  for (const [a, b] of rows) console.log(`${a.padEnd(14)} ${b}`);
}

async function download() {
  const map = JSON.parse(readFileSync(MAP, 'utf8'));
  mkdirSync(OUT_DIR, { recursive: true });
  const out = {};
  for (const [name, v] of Object.entries(map)) {
    if (!v) continue;
    const d = await itunes('lookup', { id: String(v.id), country: v.country });
    await sleep(3200);
    const art = d.results[0]?.artworkUrl512;
    if (!art) {
      console.warn(`missing: ${name}`);
      continue;
    }
    // bb = 满铺正方形（不带圆角），由界面统一裁圆角；256px webp 约 5KB
    const res = await fetch(art.replace(/\/[^/]+$/, '/256x256bb.webp'));
    // 文件名只用应用 ID：纯 ASCII，打包和 URL 都不会出问题
    const file = `${v.id}.webp`;
    if (!res.ok) throw new Error(String(res.status));
    writeFileSync(`${OUT_DIR}/${file}`, Buffer.from(await res.arrayBuffer()));
    out[name] = `app-icons/${file}`;
    console.log(`ok ${name} → ${file}`);
  }
  writeFileSync('src/data/appIcons.local.json', JSON.stringify(out, null, 2) + '\n');
}

const cmd = process.argv[2];
if (cmd === 'suggest') await suggest();
else if (cmd === 'download') await download();
else console.log('usage: node scripts/app-icons.mjs suggest | download');
