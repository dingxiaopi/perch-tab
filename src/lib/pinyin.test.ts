import { beforeAll, describe, expect, it } from 'vitest';
import { bestScore, fuzzyScore } from './fuzzy';
import { ensurePinyin, pinyinIndex } from './pinyin';

describe('pinyin search', () => {
  it('finds nothing before the table is loaded', () => {
    expect(pinyinIndex('weibo', '微博')).toBeNull();
  });
  describe('loaded', () => {
    beforeAll(() => ensurePinyin());
    it.each([
      ['weibo', '微博'],
      ['wb', '微博'],
      ['weib', '微博'],
      ['wbo', '微博'],
      ['yinyue', 'QQ音乐'],
      ['qqyy', 'QQ音乐'],
      ['bz', 'B站'],
      ['xian', '西安旅行'],
      ['zhong', '重要'],
      ['cq', '重庆'],
    ])('%s → %s', (q, text) => expect(fuzzyScore(q, text)).not.toBeNull());
    it.each([
      ['wx', '微博'],
      ['weibozz', '微博'],
      ['wb', 'github'],
      ['微', '微信'],
    ])('%s does not match %s by pinyin', (q, text) => expect(pinyinIndex(q, text)).toBeNull());
    it('ranks literal matches above pinyin, and pinyin above scattered letters', () => {
      expect(fuzzyScore('wb', 'wb.com')!).toBeGreaterThan(fuzzyScore('wb', '微博')!);
      expect(fuzzyScore('wb', '微博')!).toBeGreaterThan(fuzzyScore('wb', 'web')!);
      expect(bestScore('zhihu', ['知乎', 'zhihu.com'])).not.toBeNull();
    });
  });
});
