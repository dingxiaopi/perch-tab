import { expect, it } from 'vitest';
import { moveUp, snippetName, snippetsConfig } from './data';

const item = (id: string, label = '', text = id) => ({ id, label, text });

it('names a snippet by its label, or else its first line', () => {
  expect(snippetName(item('a', '邮箱', 'x@example.com'))).toBe('邮箱');
  expect(snippetName(item('a', '', '\n第一行\n第二行'))).toBe('第一行');
});

it('moves an item up, and leaves the first one alone', () => {
  const list = [item('a'), item('b'), item('c')];
  expect(moveUp(list, 'c').map((x) => x.id)).toEqual(['a', 'c', 'b']);
  expect(moveUp(list, 'a')).toBe(list);
});

it('keeps text exactly as written and drops unusable entries', () => {
  const text = '  缩进\n保留  ';
  expect(
    snippetsConfig.read({
      items: [{ id: 'a', text, label: ' 名称 ' }, { id: 'b', text: '  ' }, { text: 'x' }, null],
    }),
  ).toEqual({ items: [{ id: 'a', label: '名称', text }] });
});
