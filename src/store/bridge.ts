/** 扩展版：并入收件箱，并把地址栏搜索需要的内容同步给后台。约定见 lib/bridge.ts。 */
import { getLang, t } from '@/i18n';
import {
  INBOX_KEY,
  INBOX_LOCK,
  MIRROR_KEY,
  readInbox,
  type InboxEntry,
  type Mirror,
  type MirrorItem,
} from '@/lib/bridge';
import { allSites } from '@/lib/layout';
import { projectLinks } from '@/lib/projects';
import { BUILTIN_ENGINES } from '@/lib/search';
import { parseTodoInput } from '@/lib/todoInput';
import { useData } from './data';
import { useDesktop } from './desktop';
import { useProjects } from './projects';
import { openReading } from './reading';
import { useSettings } from './settings';
import { flushStorage } from './storage';
import { useUI } from './ui';

const MIRROR_MAX = 3000;
const MIRROR_DELAY = 1000;

/** 正在专注的项目，其次是最近编辑的 */
export function currentProject() {
  const { items } = useProjects.getState();
  const id = useData.getState().pomodoro.projectId;
  return items.find((p) => p.id === id) ?? items[0];
}

/** 把收件箱内容写入各个 store。重复并入同一批不会产生重复项 */
export function applyInbox(entries: InboxEntry[]) {
  const data = useData.getState();
  const todoIds = new Set(data.todos.map((x) => x.id));
  const todos = [...data.todos];
  const reading = [...data.reading];
  for (const e of entries) {
    if (e.kind === 'todo') {
      const text = e.text?.trim();
      if (!text || todoIds.has(e.id)) continue;
      // 「明天」以当时输入的那天为准，而不是打开新标签页的这天
      const parsed = e.parse ? parseTodoInput(text, new Date(e.at)) : { text };
      todos.unshift({ id: e.id, ...parsed, done: false, createdAt: e.at });
      continue;
    }
    const link = projectLinks([e])[0];
    if (!link) continue;
    const { items, put } = useProjects.getState();
    const project = e.kind === 'project' && items.find((p) => p.id === e.projectId);
    if (project) {
      if (!project.links.some((l) => l.url === link.url))
        put({ ...project, links: [...project.links, link], updatedAt: e.at });
    } else if (!reading.some((x) => x.url === link.url))
      // 项目已被删除时放进稍后读，不丢掉
      reading.unshift({ ...link, read: false, savedAt: e.at });
  }
  useData.setState({ todos, reading });
}

async function drain() {
  await navigator.locks.request(INBOX_LOCK, async () => {
    const entries = readInbox((await chrome.storage.local.get(INBOX_KEY))[INBOX_KEY]);
    if (!entries.length) return;
    // 其它标签页可能刚写入过，先读到最新再改
    await Promise.all([useData.persist.rehydrate(), useProjects.persist.rehydrate()]);
    applyInbox(entries);
    // 落盘之后才清空收件箱，中途关闭页面最多重做一遍，不会丢
    if (!flushStorage()) return;
    await chrome.storage.local.remove(INBOX_KEY);
    if (document.visibilityState !== 'visible') return;
    useUI
      .getState()
      .toast(
        t('inbox.added', { n: entries.length }),
        entries.some((e) => e.kind === 'reading')
          ? { label: t('reading.view'), run: openReading }
          : undefined,
      );
  });
}

export function buildMirror(): Mirror {
  const items = new Map<string, MirrorItem>();
  const add = (title: string, url: string) => {
    if (!items.has(url) && /^https?:/.test(url)) items.set(url, { title, url });
  };
  for (const site of allSites(useDesktop.getState().groups)) add(site.name, site.url);
  for (const p of useProjects.getState().items) for (const l of p.links) add(l.title, l.url);
  for (const r of useData.getState().reading) add(r.title, r.url);
  const { engine: id, customEngines } = useSettings.getState();
  const engine =
    [...BUILTIN_ENGINES, ...customEngines].find((e) => e.id === id) ?? BUILTIN_ENGINES[0]!;
  const project = currentProject();
  return {
    lang: getLang(),
    engine: engine.url.includes('%s') ? engine.url : engine.url + '%s',
    ...(project && {
      project: { id: project.id, name: project.name.trim() || t('project.untitled') },
    }),
    items: [...items.values()].slice(0, MIRROR_MAX),
  };
}

export function startBridge(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = '';
  const push = () => {
    const mirror = buildMirror();
    const json = JSON.stringify(mirror);
    if (json === last) return;
    last = json;
    void chrome.storage.local.set({ [MIRROR_KEY]: mirror });
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(push, MIRROR_DELAY);
  };
  const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === 'local' && changes[INBOX_KEY]?.newValue) run();
  };
  const run = () => void drain().catch((e) => console.error('[Perch] 收件箱并入失败', e));
  chrome.storage.onChanged.addListener(onChanged);
  const offs = [
    useDesktop.subscribe((s, p) => s.groups !== p.groups && schedule()),
    useProjects.subscribe(schedule),
    useSettings.subscribe(schedule),
    useData.subscribe(
      (s, p) =>
        (s.reading !== p.reading || s.pomodoro.projectId !== p.pomodoro.projectId) && schedule(),
    ),
  ];
  run();
  push();
  return () => {
    clearTimeout(timer);
    chrome.storage.onChanged.removeListener(onChanged);
    offs.forEach((off) => off());
  };
}
