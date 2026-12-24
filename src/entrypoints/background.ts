/**
 * 后台脚本：关掉新标签页也能用的部分。
 * - 右键菜单、快捷键：把网页、链接、选中的文字放进收件箱，新标签页打开时并入
 * - 地址栏输入 p + 空格：搜索栖点里的网站、稍后读和项目网页
 * - 到点提醒：按页面给出的清单设闹钟并发系统通知
 *
 * 只在用户点击菜单或按快捷键时读取当前网页的标题和网址，不注入脚本，不监听浏览记录。
 */
import { defineBackground } from 'wxt/utils/define-background';
import { detectLang, setLang, t } from '@/i18n';
import { MIRROR_KEY, pushInbox, type InboxEntry, type Mirror } from '@/lib/bridge';
import { bestScore } from '@/lib/fuzzy';
import { ensurePinyin } from '@/lib/pinyin';
import { planReminders, readReminders, REMINDERS_KEY, SCHEDULED_KEY } from '@/lib/reminders';
import { parseTodoInput } from '@/lib/todoInput';
import { isSafeUrl, looksLikeUrl, normalizeUrl } from '@/lib/url';
import { uid } from '@/lib/utils';

const WEB = ['http://*/*', 'https://*/*'];
const TASK = /^(?:待办|todo)[:：\s]+(.+)$/i;

async function mirror(): Promise<Mirror> {
  const m = (await chrome.storage.local.get(MIRROR_KEY))[MIRROR_KEY] as Mirror | undefined;
  const value = m ?? { lang: detectLang(), items: [] };
  setLang(value.lang);
  return value;
}

/* ───────── 保存 ───────── */

async function badge(ok: boolean) {
  await chrome.action.setBadgeBackgroundColor({ color: ok ? '#16946d' : '#d13a30' });
  await chrome.action.setBadgeText({ text: ok ? '✓' : '!' });
  setTimeout(() => void chrome.action.setBadgeText({ text: '' }), 1600);
}

async function save(entry: Omit<InboxEntry, 'id' | 'at'>) {
  try {
    if (entry.kind !== 'todo' && !/^https?:/.test(entry.url ?? '')) return await badge(false);
    await pushInbox({ ...entry, id: uid('i'), at: Date.now() });
    await badge(true);
  } catch (e) {
    console.error('[Perch] 保存失败', e);
    await badge(false);
  }
}

/* ───────── 右键菜单 ───────── */

async function buildMenus() {
  const { project } = await mirror();
  await navigator.locks.request('perch:menus', async () => {
    await chrome.contextMenus.removeAll();
    const add = (id: string, title: string, contexts: ['page' | 'link' | 'selection']) =>
      chrome.contextMenus.create({ id, title, contexts, documentUrlPatterns: WEB }, () => {
        void chrome.runtime.lastError;
      });
    add('page', t('bg.savePage'), ['page']);
    add('link', t('bg.saveLink'), ['link']);
    add('todo', t('bg.saveTodo'), ['selection']);
    // 菜单标题里 & 是快捷键标记，% 开头的 %s 会被替换成选中文字
    if (project)
      add('project', t('bg.saveProject', { name: project.name.replace(/[&%]/g, ' ') }), ['page']);
  });
}

async function onMenu(info: chrome.contextMenus.OnClickData, tab?: chrome.tabs.Tab) {
  const url = info.pageUrl;
  const title = tab?.title;
  if (info.menuItemId === 'link') await save({ kind: 'reading', url: info.linkUrl });
  else if (info.menuItemId === 'todo')
    await save({ kind: 'todo', text: (info.selectionText ?? '').trim().slice(0, 300) });
  else if (info.menuItemId === 'project')
    await save({ kind: 'project', url, title, projectId: (await mirror()).project?.id });
  else await save({ kind: 'reading', url, title });
}

/* ───────── 地址栏 ───────── */

const xml = (s: string) =>
  s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`).replace(/\p{Cc}/gu, ' ');

async function search(query: string) {
  const { items } = await mirror();
  await ensurePinyin();
  return items
    .map((item) => ({ item, score: bestScore(query, [item.title, item.url]) }))
    .filter((x): x is { item: Mirror['items'][number]; score: number } => x.score !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((x) => x.item);
}

async function onOmniboxInput(text: string, suggest: (r: chrome.omnibox.SuggestResult[]) => void) {
  const query = text.trim();
  await mirror();
  const task = TASK.exec(query)?.[1];
  await chrome.omnibox.setDefaultSuggestion({
    description: task
      ? xml(t('palette.addTodo', { text: parseTodoInput(task).text }))
      : xml(query ? t('bg.searchFor', { query }) : t('bg.omnibox')),
  });
  if (!query || task) return suggest([]);
  suggest(
    (await search(query)).map((item) => ({
      content: item.url,
      description: `${xml(item.title)} <url>${xml(item.url)}</url>`,
    })),
  );
}

async function onOmniboxEnter(
  text: string,
  disposition: `${chrome.omnibox.OnInputEnteredDisposition}`,
) {
  const query = text.trim();
  if (!query) return;
  const task = TASK.exec(query)?.[1];
  if (task) return save({ kind: 'todo', text: task, parse: true });
  const direct = looksLikeUrl(query) ? normalizeUrl(query) : null;
  const url = direct ?? (await search(query))[0]?.url;
  if (!url) {
    if (disposition === 'newBackgroundTab') {
      const tab = await chrome.tabs.create({ active: false });
      if (tab.id !== undefined) await chrome.search.query({ text: query, tabId: tab.id });
    } else {
      await chrome.search.query({
        text: query,
        disposition: disposition === 'currentTab' ? 'CURRENT_TAB' : 'NEW_TAB',
      });
    }
    return;
  }
  if (!isSafeUrl(url)) return;
  if (disposition === 'currentTab') await chrome.tabs.update({ url });
  else await chrome.tabs.create({ url, active: disposition === 'newForegroundTab' });
}

/* ───────── 提醒 ───────── */

const ALARM = 'perch:reminder';

/** 只设一个闹钟，指向最近的一条；响了以后重新计算 */
async function syncReminders() {
  await navigator.locks.request('perch:reminders', async () => {
    const stored = await chrome.storage.local.get([REMINDERS_KEY, SCHEDULED_KEY]);
    // 闹钟可能比预定时间早几毫秒触发
    const now = Date.now() + 500;
    const { fire, scheduled } = planReminders(
      readReminders(stored[SCHEDULED_KEY]),
      readReminders(stored[REMINDERS_KEY]),
      now,
    );
    await chrome.storage.local.set({ [SCHEDULED_KEY]: scheduled });
    const next = Math.min(...scheduled.map((r) => r.at));
    if (Number.isFinite(next)) await chrome.alarms.create(ALARM, { when: next });
    else await chrome.alarms.clear(ALARM);
    // 通知是可选权限，没有授权时这个对象不存在
    if (!chrome.notifications) return;
    for (const r of fire)
      await chrome.notifications.create(`${r.id}@${r.at}`, {
        type: 'basic',
        iconUrl: chrome.runtime.getURL('/icon/128.png'),
        title: r.title,
        message: r.body,
      });
  });
}

const run = (task: Promise<unknown>) => void task.catch((e) => console.error('[Perch]', e));

/** 通知权限是后来才授予的：拿到以后补挂点击事件 */
let listening = false;
function listenNotifications() {
  if (listening || !chrome.notifications) return;
  listening = true;
  chrome.notifications.onClicked.addListener((id) => {
    run(chrome.notifications.clear(id));
    run(chrome.tabs.create({}));
  });
}

export default defineBackground(() => {
  // 监听必须同步注册，后台被唤醒时才收得到触发它的事件
  chrome.runtime.onInstalled.addListener(() => {
    run(buildMenus());
    run(syncReminders());
  });
  chrome.runtime.onStartup.addListener(() => {
    run(buildMenus());
    run(syncReminders());
  });
  chrome.action.onClicked.addListener(() => run(chrome.tabs.create({})));
  chrome.contextMenus.onClicked.addListener((info, tab) => run(onMenu(info, tab)));
  chrome.commands.onCommand.addListener((command, tab) => {
    if (command === 'save-page') run(save({ kind: 'reading', url: tab?.url, title: tab?.title }));
  });
  chrome.omnibox.onInputChanged.addListener((text, suggest) => run(onOmniboxInput(text, suggest)));
  chrome.omnibox.onInputEntered.addListener((text, how) => run(onOmniboxEnter(text, how)));
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === ALARM) run(syncReminders());
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[REMINDERS_KEY]) run(syncReminders());
    const { oldValue, newValue } = (changes[MIRROR_KEY] ?? {}) as {
      oldValue?: Mirror;
      newValue?: Mirror;
    };
    if (
      newValue &&
      (oldValue?.lang !== newValue.lang ||
        oldValue.project?.id !== newValue.project?.id ||
        oldValue.project?.name !== newValue.project?.name)
    )
      run(buildMenus());
  });
  chrome.permissions.onAdded.addListener(listenNotifications);
  listenNotifications();
});
