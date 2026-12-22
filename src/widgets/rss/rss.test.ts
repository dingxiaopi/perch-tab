import { expect, it } from 'vitest';
import { feedUrl, rssConfig } from './data';
import { decodeFeed, findFeed, parseFeed } from './parse';

const now = Date.parse('2026-12-22T00:00:00Z');
const parse = (xml: string) => parseFeed(xml, 'https://blog.test/feed.xml', now);

it('reads RSS, newest first, with plain-text titles', () => {
  const feed = parse(`<?xml version="1.0"?><rss version="2.0"><channel>
    <title><![CDATA[我的 & 博客]]></title><link>https://blog.test/</link>
    <!-- <item><title>注释</title><link>https://blog.test/no</link></item> -->
    <item><media:title>别取我</media:title><title>旧 &amp;amp; &lt;b&gt;粗&lt;/b&gt;</title>
      <link>https://blog.test/1</link><pubDate>Mon, 14 Dec 2026 08:00:00 GMT</pubDate></item>
    <item><title><![CDATA[新 <em>文章</em>&hellip;]]></title><atom:link href="https://x.test/"/>
      <link><![CDATA[https://blog.test/2?a=1&b=2]]></link><pubDate>Mon, 21 Dec 2026 08:00:00 +0800</pubDate></item>
    <item><title>重复</title><link>https://blog.test/1</link></item>
    <item><title>脚本</title><link>javascript:alert(1)</link></item>
    <item><title>只有 guid</title><guid>https://blog.test/3</guid></item>
  </channel></rss>`)!;
  expect(feed.title).toBe('我的 & 博客');
  expect(feed.items.map((x) => [x.title, x.url])).toEqual([
    ['新 文章…', 'https://blog.test/2?a=1&b=2'],
    ['旧 & 粗', 'https://blog.test/1'],
    ['只有 guid', 'https://blog.test/3'],
  ]);
});

it('reads Atom, relative links and clamps future dates', () => {
  const feed = parse(`<feed xmlns="http://www.w3.org/2005/Atom"><title>A</title>
    <entry><title type="text">a &lt; b</title><link rel="self" href="/self"/>
      <link rel="alternate" href="/post?x=1&amp;y=2"/><updated>2099-01-01T00:00:00Z</updated></entry>
    <entry><title type="html">&lt;i&gt;斜&lt;/i&gt;体</title><link href='https://b.test/'/></entry></feed>`)!;
  expect(feed.items).toEqual([
    { title: 'a < b', url: 'https://blog.test/post?x=1&y=2', at: now },
    { title: '斜体', url: 'https://b.test/', at: undefined },
  ]);
});

it('reads RSS 1.0, rejects web pages and survives broken input', () => {
  expect(
    parse(
      '<rdf:RDF><channel><title>R</title></channel><item rdf:about="x"><title>一</title><link>https://r.test/</link><dc:date>2026-12-01</dc:date></item></rdf:RDF>',
    )!.items,
  ).toHaveLength(1);
  expect(parse('<!doctype html><html><title>x</title></html>')).toBeNull();
  expect(parse('')).toBeNull();
  expect(parse('<rss><item><title>没有结尾')!.items).toEqual([]);
  // 大量不成对的标记不能拖慢页面
  const start = performance.now();
  parse('<rss>' + '<![CDATA['.repeat(100_000) + '<item>'.repeat(100_000) + '<!--'.repeat(100_000));
  expect(performance.now() - start).toBeLessThan(1000);
});

it('finds the feed a page declares', () => {
  const page = (link: string) => findFeed(`<head>${link}</head>`, 'https://blog.test/a/');
  expect(
    page(
      '<link rel="stylesheet" href="x.css"><link href="/rss.xml" type="application/rss+xml" rel="alternate">',
    ),
  ).toBe('https://blog.test/rss.xml');
  expect(page('<link rel="alternate" hreflang="en" href="/en">')).toBeUndefined();
});

it('decodes the declared charset', () => {
  const gbk = new Uint8Array([0xd6, 0xd0, 0xce, 0xc4]);
  expect(decodeFeed(gbk.buffer, 'text/xml; charset=gb2312')).toBe('中文');
  const xml = new TextEncoder().encode('<?xml version="1.0" encoding="GBK"?>');
  expect(decodeFeed(new Uint8Array([...xml, ...gbk]).buffer)).toContain('中文');
  expect(decodeFeed(new TextEncoder().encode('中文').buffer, 'text/xml; charset=nope')).toBe(
    '中文',
  );
});

it('normalizes addresses and stored sources', () => {
  expect(feedUrl(' blog.test/feed ')).toBe('https://blog.test/feed');
  expect(feedUrl('http://blog.test/')).toBe('https://blog.test/');
  expect(feedUrl('feed://blog.test/rss')).toBe('https://blog.test/rss');
  expect(feedUrl('feed:https://blog.test/rss')).toBe('https://blog.test/rss');
  expect(feedUrl('javascript:alert(1)')).toBeNull();
  expect(feedUrl('https://user:pw@blog.test/')).toBeNull();
  const source = { url: 'https://a.test/', title: '' };
  expect(rssConfig.read({ sources: [source, source, { url: 'http://b.test/' }, null] })).toEqual({
    sources: [{ url: 'https://a.test/', title: 'a.test' }],
  });
});
