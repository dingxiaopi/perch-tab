import { describe, expect, it } from 'vitest';
import infinityRaw from './fixtures/migrate/backup.infinity?raw';
import itabRaw from './fixtures/migrate/itab.itabdata?raw';
import wetabRaw from './fixtures/migrate/wetab.data?raw';
import { migrationToGroups, parseMigration, type MigEntry, type Migration } from './migrate';
import { sanitizeGroups } from './schema';

const parse = (raw: string) => parseMigration(raw) as Migration;
const urls = (entries: MigEntry[]) =>
  entries.map((e) => (e.type === 'folder' ? e.children.map((c) => c.url) : e.url));

describe('migrate: iTab (.itabdata)', () => {
  const m = parse(itabRaw);

  it('detects iTab and turns navConfig groups into groups', () => {
    expect(m.source).toBe('itab');
    // 只有组件的分组没有可导入的网站，直接略去
    expect(m.groups.map((g) => [g.name, g.icon])).toEqual([
      ['主页', 'House'],
      ['程序员', 'Code'],
    ]);
  });

  it('keeps sites and folders, drops widgets, internal pages and unsafe links', () => {
    expect(urls(m.groups[0]!.entries)).toEqual([
      'https://github.com/',
      'https://example.com/team?tab=1',
      ['https://video.example.org/', 'https://music.example.org/'],
    ]);
    expect(urls(m.groups[1]!.entries)).toEqual([
      'http://github.com/',
      'https://developer.mozilla.org/zh-CN/',
      'https://docs.example.net/guide',
    ]);
    // 2 个组件 + itab://add + chrome:// + javascript: + data:
    expect(m.unsupported).toBe(6);
  });

  it('keeps text icons with their label and color, but not remote images or unsafe colors', () => {
    const [github, team, folder] = m.groups[0]!.entries;
    expect(github).toMatchObject({ name: 'GitHub', icon: { mode: 'auto' } });
    expect(team).toMatchObject({ icon: { mode: 'text', text: '看板', bg: '#1581ff' } });
    expect(folder).toMatchObject({ type: 'folder', name: '影音' });
    const music = folder!.type === 'folder' ? folder.children[1] : undefined;
    expect(music?.icon).toEqual({ mode: 'text', text: '音乐台啊' });
  });
});

describe('migrate: Infinity (.infinity)', () => {
  const m = parse(infinityRaw);

  it('detects Infinity and turns each page into a group', () => {
    expect(m.source).toBe('infinity');
    expect(m.groups.map((g) => g.name)).toEqual(['第 1 页', '第 2 页']);
  });

  it('reads folders, trims targets and skips app pages and javascript:', () => {
    expect(urls(m.groups[0]!.entries)).toEqual([
      'https://example.com/',
      'https://docs.example.org/',
      ['https://calendar.example.com/', 'https://mail.example.com/'],
    ]);
    expect(urls(m.groups[1]!.entries)).toEqual([
      'http://www.example.com/',
      'https://news.example.net/',
    ]);
    expect(m.unsupported).toBe(2);
  });

  it('maps color icons to text icons', () => {
    expect(m.groups[0]!.entries[1]).toMatchObject({
      name: '文档',
      icon: { mode: 'text', text: '文档', bg: 'rgb(32, 40, 58)' },
    });
    expect(m.groups[0]!.entries[0]).toMatchObject({ icon: { mode: 'auto' } });
  });

  it('names a single page after the product', () => {
    const one = JSON.parse(infinityRaw);
    one.data.site.sites = one.data.site.sites.slice(0, 1);
    expect(parse(JSON.stringify(one)).groups.map((g) => g.name)).toEqual(['Infinity']);
  });
});

describe('migrate: WeTab', () => {
  const m = parse(wetabRaw);

  it('detects WeTab and keeps its categories as groups', () => {
    expect(m.source).toBe('wetab');
    expect(m.groups.map((g) => g.name)).toEqual(['首页', '娱乐']);
  });

  it('flattens nested folders and drops widgets and data: links', () => {
    expect(urls(m.groups[0]!.entries)).toEqual([
      'https://example.com/',
      'https://notes.example.org/',
      ['https://learn.example.org/', 'https://dict.example.net/'],
      ['https://only.example.com/'],
    ]);
    expect(m.unsupported).toBe(2);
  });

  it('ignores the transparent placeholder color', () => {
    expect(m.groups[1]!.entries[1]).toMatchObject({ icon: { mode: 'text', text: '视' } });
    expect(m.groups[1]!.entries[1]!.type === 'site' && m.groups[1]!.entries[1]!.icon.bg).toBe(
      undefined,
    );
  });
});

describe('migrate: detection', () => {
  it('returns null for other JSON and throws on broken files', () => {
    expect(parseMigration('{"groups": []}')).toBeNull();
    expect(parseMigration('[1, 2]')).toBeNull();
    expect(parseMigration('{"data": {"site": {"sites": [1]}}}')).toBeNull();
    expect(() => parseMigration('<!DOCTYPE NETSCAPE-Bookmark-file-1>')).toThrow();
  });

  it('accepts a UTF-8 BOM', () => {
    expect(parseMigration('\uFEFF' + wetabRaw)?.source).toBe('wetab');
  });
});

describe('migrate: conversion', () => {
  it('skips URLs already on the desktop and repeated within the file', () => {
    const { groups, added, skipped } = migrationToGroups(parse(itabRaw).groups, [
      'https://developer.mozilla.org/zh-CN',
    ]);
    // github 重复一次，MDN 已存在
    expect(skipped).toBe(2);
    expect(added).toBe(5);
    expect(groups[1]!.items.map((i) => i.type === 'site' && i.name)).toEqual(['缺协议']);
  });

  it('turns one-site folders into icons and drops empty groups', () => {
    const { groups } = migrationToGroups(parse(wetabRaw).groups, ['https://video.example.com']);
    const home = groups[0]!.items;
    expect(home.map((i) => i.type)).toEqual(['site', 'site', 'folder', 'site']);
    expect(home[2]).toMatchObject({ type: 'folder', name: '学习', size: '1x1' });
    // 「娱乐」两个网址都重复了
    expect(groups).toHaveLength(1);
  });

  it('produces data that passes the desktop schema unchanged', () => {
    for (const raw of [itabRaw, infinityRaw, wetabRaw]) {
      const { groups } = migrationToGroups(parse(raw).groups, []);
      expect(sanitizeGroups(groups)).toEqual(groups);
    }
  });
});
