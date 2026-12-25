// Keep existing weather/data attributions. Generate bundled software notices from installed licenses.
import { readFile, readdir, writeFile } from 'node:fs/promises';
const file = 'src/public/credits.txt';
const marker = '--- Bundled third-party software ---';
const current = await readFile(file, 'utf8');
const notices = [current.split(marker)[0].trimEnd(), marker];
const packages = [
  'react',
  'react-dom',
  'scheduler',
  'clsx',
  'zustand',
  'lucide-react',
  'lunar-javascript',
  'motion',
  'framer-motion',
  'motion-dom',
  'motion-utils',
  '@noble/ciphers',
  'simple-icons',
  'pinyin-pro',
  'tailwindcss',
];
const lock = JSON.parse(await readFile('package-lock.json', 'utf8'));
for (const dependency of Object.keys(lock.packages[''].dependencies)) {
  if (![...packages, '@photostructure/tz-lookup', 'uqr', 'suncalc'].includes(dependency))
    throw new Error('Review third-party notice for ' + dependency);
}
for (const name of packages) {
  const dir = 'node_modules/' + name;
  const { version } = JSON.parse(await readFile(dir + '/package.json', 'utf8'));
  if (lock.packages[dir].version !== version) throw new Error('Install locked version of ' + name);
  const license = (await readdir(dir)).find((path) => /^licen[sc]e(\.md|\.txt)?$/i.test(path));
  if (!license) throw new Error('Missing license for ' + name);
  const text = await readFile(dir + '/' + license, 'utf8');
  notices.push(name + ' ' + version, text.trim().replace(/[ \t]+$/gm, ''));
}
const result = notices.join('\n\n') + '\n';
if (result !== current) await writeFile(file, result);
