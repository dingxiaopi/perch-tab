import { describe, expect, it } from 'vitest';
import { closedAgo, readClosed } from './closedTabs';

const own = 'chrome-extension://x/newtab.html';
const tab = (url: string, title = '', sessionId?: string) =>
  ({ url, title, sessionId }) as chrome.tabs.Tab;

describe('recently closed', () => {
  it('reads tabs and windows, skipping new tab pages', () => {
    const list = readClosed(
      [
        { lastModified: 10, tab: tab('https://a.test/', ' A ', '1') },
        { lastModified: 9, tab: tab(own + '?q=1', '栖点', '2') },
        { lastModified: 8, tab: tab('chrome://newtab/', '', '3') },
        {
          lastModified: 7,
          window: {
            sessionId: '4',
            tabs: [tab('https://b.test/'), tab(own), tab('https://c.test/', 'C')],
          } as chrome.windows.Window,
        },
        {
          lastModified: 6,
          window: { sessionId: '5', tabs: [tab(own)] } as chrome.windows.Window,
        },
        // 没有 tabs 权限时拿不到网址
        { lastModified: 5, tab: { sessionId: '6' } as chrome.tabs.Tab },
      ],
      own,
    );
    expect(list).toEqual([
      { id: '1', at: 10_000, window: false, pages: [{ url: 'https://a.test/', title: 'A' }] },
      {
        id: '4',
        at: 7000,
        window: true,
        pages: [
          { url: 'https://b.test/', title: 'https://b.test/' },
          { url: 'https://c.test/', title: 'C' },
        ],
      },
    ]);
  });

  it('describes how long ago, and never in the future', () => {
    const now = 100 * 86_400_000;
    expect(closedAgo(now + 5000, now, 'en')).toBe('this minute');
    expect(closedAgo(now - 5 * 60_000, now, 'en')).toBe('5 minutes ago');
    expect(closedAgo(now - 3 * 3_600_000, now, 'zh')).toBe('3小时前');
    expect(closedAgo(now - 2 * 86_400_000, now, 'en')).toBe('2 days ago');
  });
});
