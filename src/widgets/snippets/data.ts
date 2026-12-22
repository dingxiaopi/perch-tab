import { defineConfig } from '../define';

export interface Snippet {
  id: string;
  /** 没填名称时显示内容的第一行 */
  label: string;
  text: string;
}
export interface SnippetsConfig {
  items: Snippet[];
}

export const MAX_SNIPPETS = 50;
export const MAX_LABEL = 40;
export const MAX_TEXT = 5000;

function readSnippet(raw: unknown): Snippet[] {
  const x = raw as Partial<Snippet> | null;
  if (!x || typeof x.id !== 'string' || !x.id || typeof x.text !== 'string' || !x.text.trim())
    return [];
  const label = typeof x.label === 'string' ? x.label.trim().slice(0, MAX_LABEL) : '';
  return [{ id: x.id, label, text: x.text }];
}

/** 可能含个人信息，不参与浏览器同步 */
export const snippetsConfig = defineConfig<SnippetsConfig>({
  kind: 'snippets',
  scope: 'instance',
  initial: () => ({ items: [] }),
  read: (raw) => {
    const items = (raw as Partial<SnippetsConfig> | null)?.items;
    if (!Array.isArray(items)) return null;
    return { items: [...new Map(items.flatMap(readSnippet).map((x) => [x.id, x])).values()] };
  },
});

export const snippetName = ({ label, text }: Pick<Snippet, 'label' | 'text'>) =>
  label || text.trim().split('\n')[0]!.slice(0, 80);

export function moveUp(items: Snippet[], id: string): Snippet[] {
  const i = items.findIndex((x) => x.id === id);
  return i < 1 ? items : items.toSpliced(i - 1, 2, items[i]!, items[i - 1]!);
}
