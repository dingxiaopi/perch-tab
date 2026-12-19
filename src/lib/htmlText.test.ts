import { describe, expect, it } from 'vitest';
import { decodeEntities, htmlToText } from './htmlText';

describe('htmlToText', () => {
  it.each([
    ['<meta charset=\'utf-8\'><a href="https://a.test">R&amp;D <b>Docs</b></a>', 'R&D Docs'],
    ['<!--StartFragment--><i title="x > y">t</i><!--EndFragment-->', 't'],
    ['if a < b then c > d', 'if a < b then c > d'],
    ['I <3 U', 'I <3 U'],
    ['a<br/>b', 'ab'],
    // 没有闭合的标签当作文字，不丢内容
    ['name <b', 'name <b'],
    ['it <b title="x>y', 'it y'],
    ['<!-- x <b>y</b>', 'y'],
    // 转义的标签是文字，不会再被当成标签处理
    ['&lt;script&gt;x&lt;/script&gt;', '<script>x</script>'],
    ['', ''],
  ])('%s', (html, text) => {
    expect(htmlToText(html)).toBe(text);
  });

  it('keeps unknown entities and survives invalid code points', () => {
    expect(decodeEntities('&#x4F60;&#22909; &copy; &constructor;')).toBe(
      '你好 &copy; &constructor;',
    );
    expect(decodeEntities('a&#99999999;b&#xD800;c&#0;')).toBe('a\ufffdb\ufffdc\ufffd');
  });

  it('stays fast on hostile input', () => {
    for (const part of ['<a x=">"', '<!--', '<a "', '<a \'>"', '<', '<a>', '&#'])
      expect(typeof htmlToText(part.repeat(200_000))).toBe('string');
  });
});
