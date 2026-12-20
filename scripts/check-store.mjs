// 对最终 ZIP 做静态预检。只读取压缩包，不在工作目录解压任何文件。
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';

const pkg = JSON.parse(await readFile('package.json', 'utf8'));
const version = pkg.version;
assert.match(version, /^\d+\.\d+\.\d+$/, 'Store releases need a numeric version');
const filename = `${pkg.name}-${version}-chrome.zip`;
const zip = '.output/' + filename;
const unzip = (...args) => execFileSync('unzip', args, { maxBuffer: 24 * 1024 * 1024 });
unzip('-tq', zip);
const files = unzip('-Z1', zip).toString().trim().split('\n');
assert.equal(new Set(files).size, files.length, 'Duplicate ZIP paths');
for (const file of files) {
  assert.match(file, /^[a-zA-Z0-9_./-]+$/);
  assert.doesNotMatch(
    file,
    /(^|\/)\.|^\/|\.(map|pem|key|zip|ts|tsx)$|^(_metadata|app-icons|site|store|node_modules)\//i,
  );
}
const read = (file) => unzip('-p', zip, file);
const manifest = JSON.parse(read('manifest.json'));
assert.equal(manifest.manifest_version, 3);
assert.equal(manifest.version, version);
assert.equal(manifest.version_name ?? version, version);
assert.deepEqual(manifest.chrome_url_overrides, { newtab: 'newtab.html' });
assert.deepEqual(manifest.host_permissions, ['https://uapis.cn/*']);
assert.deepEqual(manifest.optional_host_permissions, ['https://*/*']);
assert.deepEqual(manifest.permissions.sort(), [
  'activeTab',
  'alarms',
  'contextMenus',
  'favicon',
  'search',
  'storage',
]);
assert.deepEqual(manifest.optional_permissions.sort(), ['bookmarks', 'notifications', 'tabs']);
for (const key of [
  'content_scripts',
  'declarative_net_request',
  'chrome_settings_overrides',
  'update_url',
  'key',
])
  assert.ok(!(key in manifest), key);
for (const path of [
  'newtab.html',
  manifest.action.default_popup,
  manifest.background.service_worker,
  'privacy/index.html',
  ...Object.values(manifest.icons),
])
  assert.ok(files.includes(path), path);
function png(data, w, h) {
  assert.equal(data.toString('hex', 0, 8), '89504e470d0a1a0a');
  assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20)], [w, h]);
}
for (const [size, path] of Object.entries(manifest.icons))
  png(read(path), Number(size), Number(size));
assert.deepEqual(read(manifest.icons[128]), await readFile('store/assets/icon.png'));
for (const locale of ['zh_CN', 'en']) {
  const messages = JSON.parse(read(`_locales/${locale}/messages.json`));
  assert.ok(messages.extName.message && messages.extName.message.length <= 75);
  assert.ok(messages.extDescription.message && messages.extDescription.message.length <= 132);
  const dir = 'store/assets/' + locale;
  const shots = (await readdir(dir)).filter((x) => x.endsWith('.png'));
  assert.equal(shots.length, 5);
  for (const name of shots) png(await readFile(dir + '/' + name), 1280, 800);
}
for (const [name, w, h] of [
  ['small', 440, 280],
  ['marquee', 1400, 560],
])
  png(await readFile('store/assets/' + name + '.png'), w, h);
const js = unzip('-p', zip, '*.js').toString();
assert.match(js, /chrome\.search\.query\(/);
assert.doesNotMatch(
  js,
  /open-meteo\.com|itunes\.apple\.com|mzstatic\.com|bing\.img\.run|HPImageArchive|v1\.hitokoto\.cn|__lt_jsonp|suggestion\.baidu\.com|api\.bing\.com\/osjson|declarativeNetRequest|(?:www\.google|www\.bing)\.com\/search\?|www\.baidu\.com\/s\?|\beval\(|\bnew Function\(/,
);
for (const file of files.filter((f) => f.endsWith('.html')))
  assert.doesNotMatch(read(file).toString(), /<script[^>]+src=["'](?:https?:)?\/\//i);
for (const dir of ['dist-site', 'dist-public']) {
  assert.deepEqual(await readFile(dir + '/privacy/index.html'), read('privacy/index.html'));
  const guide = await readFile(dir + '/guide/index.html', 'utf8');
  const home = await readFile(dir + '/index.html', 'utf8');
  assert.match(guide, /id="feedback"/);
  const latest = /id="updates"[\s\S]*?<small>v([\d.]+)\s/.exec(guide)?.[1];
  assert.equal(latest, version, `${dir}: update the latest changelog entry`);
  assert.ok(home.includes(`栖点 Perch · v${version}<`), `${dir}: incorrect footer version`);
  assert.doesNotMatch(home, /__ZIP__|__VERSION__/);
}
assert.doesNotMatch(await readFile('dist-public/index.html', 'utf8'), /\.zip|开发者模式/);
assert.ok(!(await readdir('dist-public', { recursive: true })).some((f) => f.endsWith('.zip')));
const bytes = await readFile(zip);
assert.deepEqual(await readFile('dist-site/' + filename), bytes);
const out = 'release/chrome-' + version;
await mkdir(out, { recursive: true });
await copyFile(zip, out + '/' + filename);
await cp('store', out + '/store', { recursive: true });
const digest = createHash('sha256').update(bytes).digest('hex');
await writeFile(out + '/SHA256SUMS', digest + '  ' + filename + '\n');
console.log(
  'Verified MV3, permissions, locales, package contents, images, policy and site builds.',
);
console.log(out + '/' + filename, digest);
