import { expect, it } from 'vitest';
import { readEntries } from './data';

it('keeps web pages and folders, and drops scripts and browser pages', () => {
  expect(
    readEntries([
      { id: '1', title: '文件夹' },
      { id: '2', title: ' 文档 ', url: 'https://a.com/x' },
      { id: '3', title: '', url: 'http://b.cn/' },
      { id: '4', title: '脚本', url: 'javascript:alert(1)' },
      { id: '5', title: '设置', url: 'chrome://settings' },
      { id: '6', title: '坏的', url: 'https://' },
    ]),
  ).toEqual([
    { id: '1', title: '文件夹' },
    { id: '2', title: '文档', url: 'https://a.com/x' },
    { id: '3', title: 'b.cn', url: 'http://b.cn/' },
  ]);
});
