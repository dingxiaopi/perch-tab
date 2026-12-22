import { describe, expect, it } from 'vitest';
import { guessName, hostOf, isSafeUrl, linksIn, looksLikeUrl, normalizeUrl } from './url';

describe('url', () => {
  it('detects url-like input', () => {
    expect(looksLikeUrl('github.com')).toBe(true);
    expect(looksLikeUrl('https://a.b/c d')).toBe(false);
    expect(looksLikeUrl('localhost:3000/x')).toBe(true);
    expect(looksLikeUrl('192.168.1.1')).toBe(true);
    expect(looksLikeUrl('react hooks')).toBe(false);
    expect(looksLikeUrl('今天天气')).toBe(false);
    expect(looksLikeUrl('node.js')).toBe(true);
  });
  it('finds links in notes without the punctuation around them', () => {
    expect(
      linksIn(
        '见https://a.com/x，然后 (http://b.cn/y). https://a.com/x\nhttps://zh.wikipedia.org/wiki/A_(B) javascript:alert(1) c.com https://',
      ),
    ).toEqual(['https://a.com/x', 'http://b.cn/y', 'https://zh.wikipedia.org/wiki/A_(B)']);
  });
  it('normalizes', () => {
    expect(normalizeUrl('github.com')).toBe('https://github.com/');
    expect(normalizeUrl('http://x.cn/a?b=1')).toBe('http://x.cn/a?b=1');
    expect(normalizeUrl('')).toBeNull();
  });
  it('rejects every spelling the browser would run as a script', () => {
    const chars = Array.from({ length: 0x300 }, (_, i) => String.fromCharCode(i));
    let checked = 0;
    for (const scheme of ['javascript', 'VBScript', 'data'])
      for (const ch of chars)
        for (const at of [0, 1, 4, scheme.length]) {
          const url = scheme.slice(0, at) + ch + scheme.slice(at) + ':alert(1)';
          // 以浏览器自己的解析结果为准
          if (!URL.canParse(url) || !/^(javascript|vbscript|data):$/.test(new URL(url).protocol))
            continue;
          checked++;
          expect(isSafeUrl(url), JSON.stringify(url)).toBe(false);
          expect(normalizeUrl(url)).toBeNull();
        }
    expect(checked).toBeGreaterThan(100);
    expect(isSafeUrl('vscode://file/a')).toBe(true);
  });
  it('host and name', () => {
    expect(hostOf('https://www.zhihu.com/hot')).toBe('zhihu.com');
    expect(guessName('https://www.notion.so')).toBe('Notion');
  });
});
