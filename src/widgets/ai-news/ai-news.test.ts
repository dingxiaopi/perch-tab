import { describe, expect, it } from 'vitest';
import { boardUrl, parseBoard, sourceLabel } from './data';

const links = (id: string) => ({
  aihot: 'https://aihot.news/items/' + id,
  original: 'https://example.org/' + id,
});

describe('AI news', () => {
  it('asks for one board in the current language', () => {
    expect(boardUrl('picks', 'zh')).toBe(
      'https://aihot.news/api/v1/items?mode=selected&limit=50&lang=zh',
    );
    expect(boardUrl('daily', 'en')).toBe('https://aihot.news/api/v1/dailies/latest?lang=en');
  });

  it('keeps what it can show and drops damaged or unsafe entries', () => {
    const { stories } = parseBoard(
      'picks',
      {
        items: [
          null,
          { title: 'no link' },
          { title: 'unsafe', links: { aihot: 'javascript:alert(1)' } },
          {
            title: ' 新模型 ',
            links: links('a'),
            source: { name: 'X：Demo Lab (@demo)' },
            summary: '摘要',
            reason: null,
            publishedAt: null,
            discoveredAt: '2026-12-24T00:00:00Z',
            category: 'ai-models',
          },
          { title: 'repeat', links: links('a') },
          { title: 'later category', links: links('b'), category: 'from-the-future' },
        ],
      },
      '快讯',
    );
    expect(stories.map((x) => x.url)).toEqual([links('a').aihot, links('b').aihot]);
    expect(stories[1]).not.toHaveProperty('category');
    expect(() => parseBoard('picks', { items: [] }, '快讯')).toThrow();
    expect(() => parseBoard('hot', 'oops', '快讯')).toThrow();
  });

  it('reads hot topics and the daily digest with its sections', () => {
    const hot = parseBoard(
      'hot',
      {
        items: [
          {
            title: '热点',
            links: { ...links('a'), story: 'https://aihot.news/story/1' },
            sourceCount: 3,
            latestAt: '2026-12-24T00:00:00Z',
          },
        ],
      },
      '快讯',
    );
    expect(hot.stories[0]).toMatchObject({ url: 'https://aihot.news/story/1', sources: 3 });
    const daily = parseBoard(
      'daily',
      {
        report: {
          date: '2026-12-25',
          sections: [{ label: '模型', items: [{ title: 'A', links: links('a') }] }, null],
          flashes: [{ title: 'B', links: links('b') }],
        },
      },
      '快讯',
    );
    expect(daily.date).toBe('2026-12-25');
    expect(daily.stories.map((x) => [x.title, x.section])).toEqual([
      ['A', '模型'],
      ['B', '快讯'],
    ]);
  });

  it('shortens source names', () => {
    expect(sourceLabel('X：Ado（Anthropic，Claude Code） (@ado)')).toBe('X @ado');
    expect(sourceLabel('X：Elon Musk (@elonmusk, xAI)')).toBe('X @elonmusk');
    expect(sourceLabel('TechCrunch：AI（RSS）')).toBe('TechCrunch：AI');
    expect(sourceLabel('IT之家·人工智能')).toBe('IT之家·人工智能');
  });
});
