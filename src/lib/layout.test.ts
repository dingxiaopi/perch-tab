import { describe, expect, it } from 'vitest';
import type { FolderItem, Group, SiteItem, WidgetItem } from '@/store/types';
import {
  allSites,
  findItem,
  insertItem,
  locate,
  mergeItems,
  moveItem,
  removeItem,
  tidyFolders,
  updateItem,
} from './layout';

const site = (id: string): SiteItem => ({
  id,
  type: 'site',
  name: id,
  url: `https://${id}.com`,
  icon: { mode: 'auto' },
});
const widget = (id: string): WidgetItem => ({ id, type: 'widget', kind: 'todo', size: '2x2' });
const folder = (id: string, children: SiteItem[]): FolderItem => ({
  id,
  type: 'folder',
  name: id,
  size: '1x1',
  children,
});

function fixture(): Group[] {
  return [
    {
      id: 'g1',
      name: 'A',
      icon: 'House',
      items: [site('a'), site('b'), widget('w'), folder('f', [site('x'), site('y')]), site('c')],
    },
    { id: 'g2', name: 'B', icon: 'Star', items: [site('d')] },
  ];
}
const ids = (g: Group[], i = 0) => g[i]!.items.map((x) => x.id);

describe('layout', () => {
  it('locates items in groups and folders', () => {
    const g = fixture();
    expect(locate(g, 'c')).toEqual({ groupIndex: 0, index: 4 });
    expect(locate(g, 'y')).toEqual({ groupIndex: 0, folderId: 'f', index: 1 });
    expect(locate(g, 'd')).toEqual({ groupIndex: 1, index: 0 });
    expect(locate(g, 'nope')).toBeNull();
    expect(findItem(g, 'x')?.id).toBe('x');
  });

  it('moves within a group (index = final position)', () => {
    const g = fixture();
    expect(ids(moveItem(g, 'a', 'g1', 2))).toEqual(['b', 'w', 'a', 'f', 'c']);
    expect(ids(moveItem(g, 'c', 'g1', 0))).toEqual(['c', 'a', 'b', 'w', 'f']);
  });

  it('moves across groups and out of folders', () => {
    const g = fixture();
    const n = moveItem(g, 'a', 'g2', 0);
    expect(ids(n, 1)).toEqual(['a', 'd']);
    const out = moveItem(g, 'x', 'g1', 0);
    expect(ids(out)).toEqual(['x', 'a', 'b', 'w', 'f', 'c']);
    expect((findItem(out, 'f') as FolderItem).children.map((c) => c.id)).toEqual(['y']);
  });

  it('refuses to put widgets or folders into folders', () => {
    const g = fixture();
    expect(moveItem(g, 'w', 'f', 0)).toBe(g);
    expect(moveItem(g, 'f', 'f', 0)).toBe(g);
  });

  it('merges two sites into a new folder at the target position', () => {
    const g = fixture();
    const { groups, folderId } = mergeItems(g, 'c', 'b', 'nf');
    expect(folderId).toBe('nf');
    expect(ids(groups)).toEqual(['a', 'nf', 'w', 'f']);
    expect((findItem(groups, 'nf') as FolderItem).children.map((c) => c.id)).toEqual(['b', 'c']);
  });

  it('merges a site into an existing folder', () => {
    const { groups, folderId } = mergeItems(fixture(), 'a', 'f', 'unused');
    expect(folderId).toBe('f');
    expect((findItem(groups, 'f') as FolderItem).children.map((c) => c.id)).toEqual([
      'x',
      'y',
      'a',
    ]);
    expect(ids(groups)).toEqual(['b', 'w', 'f', 'c']);
  });

  it('does not merge widgets or into widgets', () => {
    const g = fixture();
    expect(mergeItems(g, 'w', 'a', 'n').folderId).toBeNull();
    expect(mergeItems(g, 'a', 'w', 'n').folderId).toBeNull();
    expect(mergeItems(g, 'a', 'a', 'n').folderId).toBeNull();
  });

  it('dissolves folders with one child and drops empty ones', () => {
    let g = fixture();
    g = removeItem(g, 'x').groups;
    g = tidyFolders(g);
    expect(ids(g)).toEqual(['a', 'b', 'w', 'y', 'c']);
    const untouched = fixture();
    expect(tidyFolders(untouched)).toBe(untouched);
  });

  it('inserts, updates and lists sites', () => {
    let g = insertItem(fixture(), 'f', site('z'), 0);
    expect((findItem(g, 'f') as FolderItem).children[0]!.id).toBe('z');
    g = updateItem<SiteItem>(g, 'z', { name: 'Zed' });
    expect(findItem(g, 'z')?.type === 'site' && (findItem(g, 'z') as SiteItem).name).toBe('Zed');
    expect(
      allSites(g)
        .map((s) => s.id)
        .sort(),
    ).toEqual(['a', 'b', 'c', 'd', 'x', 'y', 'z']);
  });
});
