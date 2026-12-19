import { describe, expect, it } from 'vitest';
import { bookmarksToItems, flattenFolders, fromChromeTree, parseBookmarkHtml } from './bookmarks';
import { bestScore, fuzzyScore } from './fuzzy';
import { BUILTIN_ENGINES, engineFromPrefix } from './search';

const HTML = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
    <DT><H3 ADD_DATE="1" PERSONAL_TOOLBAR_FOLDER="true">书签栏</H3>
    <DL><p>
        <DT><A HREF="https://github.com/" ADD_DATE="1" ICON="data:...">GitHub</A>
        <DT><A HREF="https://example.com/?a=1&amp;b=2">A &amp; B</A>
        <DT><A HREF="javascript:void(0)">bookmarklet</A>
        <DT><H3>开发</H3>
        <DL><p>
            <DT><A HREF="https://developer.mozilla.org/">MDN</A>
            <DT><A HREF="https://vitejs.dev/">Vite</A>
        </DL><p>
        <DT><H3>空的</H3>
        <DL><p>
        </DL><p>
    </DL><p>
    <DT><A HREF="https://news.ycombinator.com/">HN</A>
</DL><p>`;

describe('bookmarks', () => {
  it('parses nested Netscape bookmark HTML', () => {
    const root = parseBookmarkHtml(HTML);
    expect(root.links.map((l) => l.name)).toEqual(['HN']);
    const bar = root.folders[0]!;
    expect(bar.name).toBe('书签栏');
    expect(bar.links.map((l) => l.url)).toEqual([
      'https://github.com/',
      'https://example.com/?a=1&b=2',
      'javascript:void(0)',
    ]);
    expect(bar.links[1]!.name).toBe('A & B');
    expect(bar.folders.map((f) => f.name)).toEqual(['开发', '空的']);
    expect(bar.folders[0]!.links).toHaveLength(2);
  });

  it('keeps importing when a name contains broken or odd text', () => {
    const links = parseBookmarkHtml(
      `<DL><DT><A HREF="https://a.test/">bad &#99999999;</A>
       <DT><A HREF="https://b.test/">if a < b then c > d</A></DL>`,
    ).links;
    expect(links.map((l) => l.name)).toEqual(['bad \ufffd', 'if a < b then c > d']);
  });

  it('flattens folders, drops empty ones and non-http links', () => {
    const flat = flattenFolders(parseBookmarkHtml(HTML));
    expect(flat.map((f) => [f.path, f.links.length])).toEqual([
      ['书签', 1],
      ['书签栏', 2],
      ['书签栏 / 开发', 2],
    ]);
  });

  it('converts to desktop items with dedupe', () => {
    const flat = flattenFolders(parseBookmarkHtml(HTML)).slice(1);
    // 已有的网址写法不同（无末尾斜杠、带 www）也要识别为重复
    const { items, added, skipped } = bookmarksToItems(flat, new Set(['https://www.github.com']));
    expect(skipped).toBe(1);
    expect(added).toBe(3);
    // 顶层文件夹的链接直接成为图标，子文件夹成为图标文件夹
    expect(items.map((i) => i.type)).toEqual(['site', 'folder']);
    expect(items[1]!.type === 'folder' && items[1]!.children.length).toBe(2);
  });

  it('reads the chrome.bookmarks tree', () => {
    const root = fromChromeTree([
      {
        title: '',
        children: [
          { title: '书签栏', children: [{ title: 'G', url: 'https://g.cn/' }] },
          { title: '其他书签', children: [] },
        ],
      },
    ]);
    expect(root.folders.map((f) => f.name)).toEqual(['书签栏', '其他书签']);
    expect(flattenFolders(root).map((f) => f.path)).toEqual(['书签栏']);
  });
});

describe('fuzzy', () => {
  it('ranks exact > prefix > substring > scattered', () => {
    const exact = fuzzyScore('git', 'git')!;
    const prefix = fuzzyScore('git', 'github')!;
    const sub = fuzzyScore('hub', 'github')!;
    const scattered = fuzzyScore('gth', 'github')!;
    expect(exact).toBeGreaterThan(prefix);
    expect(prefix).toBeGreaterThan(sub);
    expect(sub).toBeGreaterThan(scattered);
    expect(fuzzyScore('xyz', 'github')).toBeNull();
  });
  it('matches chinese and weights earlier fields', () => {
    expect(fuzzyScore('哔哩', '哔哩哔哩')).not.toBeNull();
    expect(bestScore('git', ['GitHub', 'github.com'])!).toBeGreaterThan(
      bestScore('git', ['Other', 'github.com'])!,
    );
  });
});

describe('engine prefix', () => {
  it('switches engine on "key + space"', () => {
    expect(engineFromPrefix('gh react', BUILTIN_ENGINES)?.engine.id).toBe('github');
    expect(engineFromPrefix('bd ', BUILTIN_ENGINES)).toMatchObject({ rest: '' });
    expect(engineFromPrefix('hello world', BUILTIN_ENGINES)).toBeNull();
    expect(engineFromPrefix('gh', BUILTIN_ENGINES)).toBeNull();
  });
});
