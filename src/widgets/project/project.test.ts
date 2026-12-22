import { expect, it } from 'vitest';
import type { Project } from '@/lib/projects';
import { pickProject } from './data';

const list = ['a', 'b', 'c'].map((id): Project => ({
  id,
  name: id,
  next: '',
  links: [],
  updatedAt: 0,
}));

it('shows the pinned project, then the one in focus, then the latest', () => {
  expect(pickProject(list, 'c', 'b')?.id).toBe('c');
  expect(pickProject(list, 'deleted', 'b')?.id).toBe('b');
  expect(pickProject(list, undefined, 'deleted')?.id).toBe('a');
  expect(pickProject([])).toBeUndefined();
});
