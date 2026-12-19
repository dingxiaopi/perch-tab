import type { Todo } from '@/store/data';
import { looksLikeUrl } from './url';
import { isExtension } from './utils';

export interface ProjectLink {
  url: string;
  title: string;
}
export interface ProjectNote {
  at: number;
  text: string;
}
export interface Project {
  id: string;
  name: string;
  next: string;
  /** 关联的待办，按添加顺序 */
  todoIds?: string[];
  note?: string;
  /** 每次收工留下的话，最新的在前 */
  log?: ProjectNote[];
  links: ProjectLink[];
  updatedAt: number;
}

const PROJECT_LOG_MAX = 100;

/** 项目里的待办。重复任务完成后会换成新的一条，沿着 nextId 找到当前这条 */
export function projectTodos(project: Project, todos: Todo[]): Todo[] {
  const byId = new Map(todos.map((x) => [x.id, x]));
  const out = new Map<string, Todo>();
  for (const id of project.todoIds ?? []) {
    let todo = byId.get(id);
    for (let i = 0; todo?.done && todo.nextId && byId.has(todo.nextId) && i < 1000; i++)
      todo = byId.get(todo.nextId);
    if (todo) out.set(todo.id, todo);
  }
  return [...out.values()];
}

/** 把上次留的话归档，同一句不重复记录 */
export function archiveNext(project: Project, now = Date.now()): ProjectNote[] {
  const log = project.log ?? [];
  const text = project.next.trim();
  return !text || log[0]?.text === text
    ? log
    : [{ at: now, text }, ...log].slice(0, PROJECT_LOG_MAX);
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
      // 旧版只能关联一条，字段名是 todoId
      todoIds: [
        ...new Set(
          (Array.isArray(p.todoIds) ? p.todoIds : [p.todoId]).filter(
            (x: unknown) => typeof x === 'string' && x,
          ),
        ),
      ] as string[],
      note: typeof p.note === 'string' ? p.note : '',
      log: (Array.isArray(p.log) ? p.log : [])
        .filter((x: Partial<ProjectNote>) => Number.isFinite(x?.at) && typeof x.text === 'string')
        .map((x: ProjectNote) => ({ at: x.at, text: x.text }))
        .slice(0, PROJECT_LOG_MAX),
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

export interface OpenTab extends ProjectLink {
  id: number;
}

/** 当前窗口里可以收起的标签页：普通网页，不含固定的标签页。需要在点击事件里调用。 */
export async function openTabs(): Promise<OpenTab[] | null> {
  if (!isExtension || !(await chrome.permissions.request({ permissions: ['tabs'] }))) return null;
  return (await chrome.tabs.query({ currentWindow: true })).flatMap((tab) => {
    const link = tab.pinned || tab.id === undefined ? undefined : projectLinks([tab])[0];
    return link ? [{ ...link, id: tab.id! }] : [];
  });
}

/**
 * 切换工作区：先打开目标项目的网页，全部成功后才关闭已经保存过的标签页。
 * 有任何一个打不开，就保留原来的标签页。
 */
export async function switchTabs(target: ProjectLink[], saved: OpenTab[]) {
  const result = await restoreLinks(target);
  const keep = new Set(projectLinks(target).map((x) => x.url));
  const closing = result.failed ? [] : saved.filter((x) => !keep.has(x.url));
  if (closing.length) await chrome.tabs.remove(closing.map((x) => x.id));
  return { ...result, closed: closing.length };
}
