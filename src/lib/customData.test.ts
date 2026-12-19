import { describe, expect, it } from 'vitest';
import { dataUrl, formatValue, listFields, pickValue, readCustomConfig } from './customData';

const data = {
  price: 1234.5,
  ok: false,
  none: null,
  nested: {
    items: [
      { id: 1, title: '甲', url: 'https://a.test' },
      { title: '乙', url: 'javascript:1' },
    ],
  },
  tags: ['x', 'y'],
  empty: [],
};

describe('custom data', () => {
  it('picks numbers, text and lists', () => {
    expect(pickValue(data, ['price'])).toEqual({ value: 1234.5 });
    expect(pickValue(data, ['ok'])).toEqual({ value: 'false' });
    expect(pickValue(data, ['nested', 'items', '1', 'title'])).toEqual({ value: '乙' });
    expect(pickValue(data, ['tags'])).toEqual({ rows: [{ text: 'x' }, { text: 'y' }] });
    // 只保留 http(s) 链接
    expect(pickValue(data, ['nested', 'items'])).toEqual({
      rows: [{ text: '甲', url: 'https://a.test' }, { text: '乙' }],
    });
  });

  it('returns null for missing, empty, object and inherited fields', () => {
    for (const path of [
      ['x'],
      ['none'],
      ['empty'],
      ['nested'],
      ['constructor'],
      ['tags', 'length', 'a'],
    ])
      expect(pickValue(data, path)).toBeNull();
  });

  it('lists only fields that can be shown', () => {
    const fields = listFields(data);
    for (const f of fields) expect(pickValue(data, f.path)).not.toBeNull();
    expect(fields.map((f) => f.path.join('.'))).toEqual([
      'price',
      'ok',
      'nested.items',
      'nested.items.0.id',
      'nested.items.0.title',
      'nested.items.0.url',
      'nested.items.1.title',
      'nested.items.1.url',
      'tags',
      'tags.0',
      'tags.1',
    ]);
    expect(listFields(42)).toEqual([{ path: [], sample: '42' }]);
  });

  it('accepts only https addresses and repairs stored settings', () => {
    expect(dataUrl(' https://a.test/x?k=1 ')).toBe('https://a.test/x?k=1');
    for (const bad of ['http://a.test', 'https://u:p@a.test', 'javascript:alert(1)', 'a.test'])
      expect(dataUrl(bad)).toBeNull();
    expect(readCustomConfig({ url: 'https://a.test/', path: ['a'], title: 3 })).toEqual({
      url: 'https://a.test/',
      path: ['a'],
    });
    expect(readCustomConfig({ url: 'https://a.test/', path: [1] })).toBeNull();
    expect(readCustomConfig(null)).toBeNull();
  });

  it('keeps small numbers readable', () => {
    expect(formatValue(0.00001234)).toBe('0.00001234');
    expect(formatValue(1234.5)).toBe('1,234.5');
    expect(formatValue('007')).toBe('007');
  });
});
