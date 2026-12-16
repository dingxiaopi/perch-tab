import { describe, it, expect } from 'vitest';
import { batchKey, makeSites, parseSites, uniqueSites } from './siteBatch';

describe('bulk site shortcuts', () => {
  it('recognizes plain links, Markdown labels and brand names in input order', () => {
    const { entries, invalid } = parseSites(
      'github.com\n[团队 看板](https://example.org/team?q=1#todo) localhost:3001',
    );
    expect(invalid).toBe(0);
    expect(entries.map((x) => x.title)).toEqual(['GitHub', '团队 看板', 'Localhost']);
    expect(entries[1].url).toBe('https://example.org/team?q=1#todo');
  });
  it('rejects malformed links, private credentials and non-web protocols', () => {
    const { entries, invalid } = parseSites(
      'file:///x javascript:alert(1) https://a:b@abc.com [test](data:text/html,abc) hello chrome://settings/',
    );
    expect(entries).toHaveLength(0);
    expect(invalid).toBe(6);
  });
  it('deduplicates without dropping anchors or query variants', () => {
    const { entries } = parseSites(
      'example.org www.example.org/ http://example.org/X/ example.org/X example.org/X#x example.org/X#y example.org/X?a=1 example.org/X?a=2',
    );
    const { sites, duplicates } = uniqueSites(entries, new Set([batchKey('https://example.org/')]));
    expect(duplicates).toBe(3);
    expect(sites).toHaveLength(5);
    expect(new Set(sites.map((s) => s.key)).size).toEqual(5);
  });
  it('gives each item an independent id and applies color only on request', () => {
    const { entries } = parseSites('github.com notion.so');
    expect(makeSites(entries)[0].icon).toEqual({ mode: 'auto' });
    const sites = makeSites(entries, '#5865de');
    expect(sites[0].id).not.toEqual(sites[1].id);
    expect(sites[1].icon).toEqual({ mode: 'text', bg: '#5865de' });
  });
});
