import { expect, it } from 'vitest';
import { readTime, transform, type Op } from './transform';

const now = new Date(2026, 11, 22, 21, 0, 5);
const run = (op: Op, text: string) => transform(op, text, now);
const rows = (op: Op, text: string) => {
  const r = run(op, text);
  return r && 'rows' in r ? Object.fromEntries(r.rows.map((x) => [x.key, x.value])) : r;
};

it('formats JSON without changing long numbers, repeated keys or text', () => {
  const source = '{"id":1234567890123456789,"a":[1.0,{}, []],"a":"x: {,} \\" y","n":null}';
  const pretty = run('format', source);
  expect(pretty).toEqual({
    text: `{
  "id": 1234567890123456789,
  "a": [
    1.0,
    {},
    []
  ],
  "a": "x: {,} \\" y",
  "n": null
}`,
  });
  expect(run('minify', (pretty as { text: string }).text)).toEqual({
    text: source.replace(', []', ',[]'),
  });
  expect(run('format', '\ufeff 5 ')).toEqual({ text: '5' });
  const nested = JSON.stringify({ a: [{ b: [[], {}], c: 'é\n' }], d: -1e-7 }, null, 2);
  expect(run('format', JSON.stringify(JSON.parse(nested)))).toEqual({ text: nested });
});

it('points at the broken part of JSON', () => {
  expect(run('format', '{\n  "a": 1,\n  b: 2\n}')).toEqual({ error: 'badJson', line: 3, col: 3 });
  expect(run('format', '{"a":')).toMatchObject({ error: 'badJson', line: 1 });
  expect(run('format', '  ')).toBeNull();
});

it('reads timestamps in any unit and local dates', () => {
  const at = Date.UTC(2026, 0, 31, 12);
  for (const text of [at / 1000, at, at + '000', at + '000000'])
    expect(readTime(String(text))!.getTime()).toBe(at);
  expect(readTime('0')!.getTime()).toBe(0);
  expect(readTime('-86400')!.getTime()).toBe(-86400_000);
  for (const text of ['2026-01-31', '2026/1/31', '2026年1月31日'])
    expect(readTime(text)).toEqual(new Date(2026, 0, 31));
  expect(readTime('2026-01-31 20:00')).toEqual(new Date(2026, 0, 31, 20));
  expect(readTime('2026-01-31T12:00:00Z')!.getTime()).toBe(at);
  for (const bad of ['2026-02-30', 'hello', 'version 5', '9999999999999999999'])
    expect(readTime(bad)?.getTime() ?? null).toBe(bad[0] === '9' ? 1e13 : null);
  expect(rows('time', '')).toMatchObject({
    local: '2026-12-22 21:00:05',
    seconds: String(now.getTime() / 1000),
  });
});

it('encodes and decodes Unicode', () => {
  const text = '栖点 🐦 a+b/c?\n' + '长'.repeat(50_000);
  const encoded = run('b64e', text) as { text: string };
  expect(run('b64d', encoded.text)).toEqual({ text });
  expect(
    run('b64d', encoded.text.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')),
  ).toEqual({ text });
  expect(run('b64d', '***')).toEqual({ error: 'badB64' });
  expect(run('b64d', '/9j/4A==')).toEqual({ error: 'notText' });
  expect(run('urld', (run('urle', text) as { text: string }).text)).toEqual({ text });
  expect(run('urle', 'a\ud800')).toEqual({ text: 'a%EF%BF%BD' });
  expect(run('urld', '%E6%A0')).toEqual({ error: 'badUrl' });
});

it('counts mixed text', () => {
  expect(rows('count', "你好 world, don't\n3.14 🐦")).toEqual({
    words: '5',
    chars: '22',
    charsNoSpace: '18',
    lines: '2',
    bytes: '29',
  });
  expect(rows('count', '')).toMatchObject({ words: '0', lines: '0' });
});
