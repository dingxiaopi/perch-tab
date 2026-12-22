import { strict as assert } from 'node:assert';
import { access, readFile, readdir } from 'node:fs/promises';

export async function checkSite(dir, version, privacy) {
  assert.deepEqual(await readFile(dir + '/privacy/index.html'), privacy);
  const guide = await readFile(dir + '/guide/index.html', 'utf8');
  const home = await readFile(dir + '/index.html', 'utf8');
  assert.match(guide, /id="feedback"/);
  const latest = /id="updates"[\s\S]*?<small>v([\d.]+)\s/.exec(guide)?.[1];
  assert.equal(latest, version, `${dir}: update the latest changelog entry`);
  assert.ok(home.includes(`栖点 Perch · v${version}<`), `${dir}: incorrect footer version`);
  assert.doesNotMatch(home, /__ZIP__|__VERSION__/);
  const app = await readFile(dir + '/app/index.html', 'utf8');
  assert.match(app, /src="\.\/assets\/index-[^"]+\.js"/);
  for (const match of app.matchAll(/(?:src|href)="\.\/([^"]+)"/g)) {
    await access(dir + '/app/' + match[1]);
  }
  if (dir !== 'dist-public') return;
  assert.match(
    await readFile(dir + '/_headers', 'utf8'),
    /\/app\/assets\/\*\n\s+Cache-Control: .*immutable/,
  );
  assert.doesNotMatch(home, /\.zip|开发者模式/);
  for (const path of await readdir(dir, { recursive: true })) {
    assert.doesNotMatch(path, /(^|\/)\.env|\.(zip|map|pem|key)$/i);
  }
  const id = process.env.PERCH_STORE_ID;
  if (id) {
    assert.ok(home.includes(`href="https://chromewebstore.google.com/detail/${id}"`));
  } else {
    assert.doesNotMatch(home, /chromewebstore\.google\.com\/detail\//);
    assert.match(home, /Chrome 版即将上线/);
  }
}
