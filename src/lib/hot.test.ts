import { describe, expect, it } from 'vitest';
import { parseBoard } from './hot';

const heat = (item: object) =>
  parseBoard({ type: 'x', list: [{ title: 'a', url: 'https://example.org', ...item }] }, 'x')[0]!
    .hot;

describe('parseBoard', () => {
  it('读取不同平台的热度写法', () => {
    expect(heat({ hot_value: '3.2万' })).toBe(32000);
    expect(heat({ hot_value: '1117531播放' })).toBe(1117531);
    expect(heat({ hot_value: '', extra: { info: ['热度: 547 万热度', '简介'] } })).toBe(5470000);
    expect(heat({ hot_value: '', extra: { info: ['热度: 7904357'] } })).toBe(7904357);
  });
  it('不是热度的文字不当作数字', () => {
    expect(heat({ hot_value: '', extra: { info: ['示例标题'] } })).toBeUndefined();
    expect(heat({ hot_value: '评论:8 点赞:48' })).toBeUndefined();
    expect(heat({})).toBeUndefined();
  });
  it('返回的榜单和请求的不一致时报错', () => {
    expect(() => parseBoard({ type: 'weibo', list: [] }, 'zhihu')).toThrow();
  });
});
