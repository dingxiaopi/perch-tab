import { copyFile, cp, readFile } from 'node:fs/promises';
import { build } from 'vite';
import { checkSite } from './check-site.mjs';

const { name, version } = JSON.parse(await readFile('package.json', 'utf8'));
const zip = `${name}-${version}-chrome.zip`;
const hosted = process.argv.includes('--public');
const outDir = hosted ? 'dist-public' : 'dist-site';
const storeId = process.env.PERCH_STORE_ID;
if (storeId && !/^[a-p]{32}$/.test(storeId)) throw new Error('Invalid Chrome Web Store ID');

function prepare(html) {
  let source = html.replaceAll('__VERSION__', version);
  if (!hosted) return source.replaceAll('__ZIP__', zip);
  const install = storeId
    ? `<p>安装后，每次新建标签页都会打开栖点。你可以在扩展管理页随时停用。</p><a class="btn primary" href="https://chromewebstore.google.com/detail/${storeId}" rel="noopener" target="_blank">前往 Chrome 应用商店安装</a>`
    : '<p>Chrome 扩展正在准备上架。你现在可以直接体验网页版，无需安装。</p><a class="btn primary" href="./app/">打开网页版</a>';
  source = source
    .replaceAll('下载 Chrome 版', storeId ? '安装 Chrome 版' : 'Chrome 版即将上线')
    .replace(
      /<!-- install:start -->[\s\S]*?<!-- install:end -->/,
      `<h2 id="install-heading">栖点 Chrome 扩展</h2>${install}`,
    );
  if (source.includes('__ZIP__')) throw new Error('Unexpected local download in the public build');
  return source;
}
await build({
  root: 'site',
  base: './',
  configFile: false,
  plugins: [{ name: 'perch-release', transformIndexHtml: { order: 'pre', handler: prepare } }],
  build: { outDir: '../' + outDir, emptyOutDir: true },
});
await build({ base: './', build: { outDir: outDir + '/app' } });
await cp('src/public/privacy', outDir + '/privacy', { recursive: true });
if (!hosted) await copyFile(`.output/${zip}`, `${outDir}/${zip}`);
await checkSite(outDir, version, await readFile('src/public/privacy/index.html'));
