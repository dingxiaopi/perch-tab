import { describe, expect, it } from 'vitest';
import { guessName, hostOf, looksLikeUrl, normalizeUrl } from './url';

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
  it('normalizes', () => {
    expect(normalizeUrl('github.com')).toBe('https://github.com/');
    expect(normalizeUrl('http://x.cn/a?b=1')).toBe('http://x.cn/a?b=1');
    expect(normalizeUrl('')).toBeNull();
  });
  it('host and name', () => {
    expect(hostOf('https://www.zhihu.com/hot')).toBe('zhihu.com');
    expect(guessName('https://www.notion.so')).toBe('Notion');
  });
});
