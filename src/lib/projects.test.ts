import { describe, it, expect, vi } from 'vitest';
import { projectLinks, readProjects, pastedLinks } from './projects';
import { calculate } from './quickActions';
import { parseBackup, BackupError } from './backup';

describe('saved pages', () => {
  it('deduplicates exact web URLs, preserving fragments, path case and query', () => {
    expect(
      pastedLinks(
        'example.com https://example.com/ https://example.com/A?q=1#b https://example.com/a?q=1#c',
      ),
    ).toEqual([
      { url: 'https://example.com/', title: 'example.com' },
      { url: 'https://example.com/A?q=1#b', title: 'example.com' },
      { url: 'https://example.com/a?q=1#c', title: 'example.com' },
    ]);
  });
  it('filters internal tabs, credentials and unsafe links on capture and hydration', () => {
    const links = [
      null,
      {},
      ...[
        'chrome://newtab',
        'javascript:alert(1)',
        'https://user:pass@example.com/',
        'file:///home',
        'bad',
      ].map((url) => ({ url })),
      { title: '  OK ', url: 'https://a.test' },
    ];
    const safe = [{ title: 'OK', url: 'https://a.test/' }];
    expect(projectLinks(links)).toEqual(safe);
    expect(
      readProjects([null, { id: '1', name: 'one', links }, { id: '1', name: 'two', links }]),
    ).toMatchObject([{ id: '1', links: safe }]);
  });
  it('rejects invalid project backups before writing any store', () => {
    expect(() =>
      parseBackup(
        JSON.stringify({
          app: 'Perch',
          'lifetab:projects': { version: 1, state: { items: [{}] } },
        }),
      ),
    ).toThrow(BackupError);
  });
  it('does not query tabs when optional permission is denied', async () => {
    vi.resetModules();
    const query = vi.fn();
    vi.stubGlobal('location', { protocol: 'chrome-extension:' });
    vi.stubGlobal('chrome', { permissions: { request: async () => false }, tabs: { query } });
    try {
      const { captureWindow } = await import('./projects');
      expect(await captureWindow()).toBeNull();
      expect(query).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
      vi.resetModules();
    }
  });
});
describe('local calculator', () => {
  it('evaluates decimal arithmetic with parentheses, precedence and unary minus', () => {
    expect(calculate('128*36')).toBe('4608');
    expect(calculate('3 × (2 + 4) ÷ -2')).toBe('-9');
    expect(calculate('0.1 + 0.2')).toBe('0.3');
  });
  it('leaves malformed queries and non-finite results alone', () => {
    for (const query of ['3 / 0', '(1+2', '1 ++', '3 2+1', 'hello', 'x+3', 'alert(0) + 1'])
      expect(calculate(query)).toBeNull();
  });
});
