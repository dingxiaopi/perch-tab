import { looksLikeUrl } from './url';
import { isExtension } from './utils';

export interface ProjectLink {
  url: string;
  title: string;
}
export interface Project {
  id: string;
  name: string;
  next: string;
  todoId?: string;
  links: ProjectLink[];
  updatedAt: number;
}

/** Only keep ordinary web pages. Preserve paths, fragments and query strings exactly. */
export function projectLinks(items: readonly unknown[]): ProjectLink[] {
  const seen = new Set<string>();
  const result: ProjectLink[] = [];
  for (const item of items) {
    if (!item || typeof item !== 'object' || !('url' in item) || typeof item.url !== 'string')
      continue;
    try {
      const u = new URL(item.url);
      if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || seen.has(u.href))
        continue;
      seen.add(u.href);
      const title = 'title' in item && typeof item.title === 'string' ? item.title.trim() : '';
      result.push({ url: u.href, title: title || u.hostname });
    } catch {
      continue;
    }
  }
  return result;
}

export function pastedLinks(text: string) {
  return projectLinks(
    text
      .trim()
      .split(/\s+/)
      .filter(looksLikeUrl)
      .map((url) => ({ url: url.includes('://') ? url : 'https://' + url })),
  );
}

export function readProjects(value: unknown): Project[] {
  if (!Array.isArray(value)) return [];
  const out: Project[] = [];
  const ids = new Set<string>();
  for (const p of value) {
    if (
      !p ||
      typeof p.id !== 'string' ||
      !p.id ||
      ids.has(p.id) ||
      typeof p.name !== 'string' ||
      !Array.isArray(p.links)
    )
      continue;
    ids.add(p.id);
    out.push({
      id: p.id,
      name: p.name,
      next: typeof p.next === 'string' ? p.next : '',
      todoId: typeof p.todoId === 'string' ? p.todoId : undefined,
      links: projectLinks(p.links),
      updatedAt: Number.isFinite(p.updatedAt) ? p.updatedAt : 0,
    });
  }
  return out;
}

// Call only on a direct click. A failed request never changes existing projects.
export async function captureWindow() {
  if (!isExtension || !(await chrome.permissions.request({ permissions: ['tabs'] }))) return null;
  return projectLinks(await chrome.tabs.query({ currentWindow: true }));
}

export async function restoreLinks(links: ProjectLink[]) {
  const targets = projectLinks(links);
  let failed = 0,
    skipped = 0;
  const existing = new Set<string>();
  if (isExtension && (await chrome.permissions.contains({ permissions: ['tabs'] }))) {
    for (const tab of await chrome.tabs.query({ currentWindow: true }))
      if (tab.url) existing.add(tab.url);
  }
  for (const { url } of targets) {
    if (existing.has(url)) {
      skipped++;
      continue;
    }
    try {
      if (isExtension) await chrome.tabs.create({ url, active: false });
      else {
        // Blank first so blocked pop-ups can be detected. Detach before navigation.
        const child = window.open('about:blank', '_blank');
        if (!child) {
          failed++;
          continue;
        }
        child.opener = null;
        child.location.replace(url);
      }
    } catch {
      failed++;
    }
  }
  return { opened: targets.length - skipped - failed, skipped, failed };
}
