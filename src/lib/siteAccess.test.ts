import { describe, it, expect } from 'vitest';
import { sitePattern } from './siteAccess';

describe('optional host scope', () => {
  it('requests the specific host without port, secret or path', () => {
    expect(sitePattern('https://Private.Example:8081/calendar?secret=123')).toBe(
      'https://private.example/*',
    );
  });
  it.each([
    'http://a.test',
    'https://*/',
    'https://*.example.org',
    'https://%2A.example.org',
    'https://name:pw@test.example',
    'bad',
  ])('rejects %s', (url) => {
    expect(sitePattern(url)).toBeNull();
  });
});
