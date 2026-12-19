/**
 * 到点提醒。
 * - 插件版：把清单同步给后台，由 chrome.alarms 触发系统通知，关掉新标签页也有效。
 * - 网页版：页面开着时用定时器触发；多个标签页之间用 localStorage 锁保证只发一次。
 * 两种版本里，当前可见的页面都会另外弹一条提示。
 */
import { t } from '@/i18n';
import { notifyFromPage } from '@/lib/notify';
import { collectReminders, REMINDERS_KEY, type Reminder } from '@/lib/reminders';
import { isExtension } from '@/lib/utils';
import { useData } from './data';
import { useSettings } from './settings';
import { useUI } from './ui';

/** setTimeout 超过约 24.8 天会溢出并立即触发，最多睡一小时再重新计算 */
const MAX_SLEEP = 3600_000;

function claim(r: Reminder): boolean {
  const lock = `lifetab:reminded:${r.id}:${r.at}`;
  try {
    if (localStorage.getItem(lock)) return false;
    localStorage.setItem(lock, '1');
    setTimeout(() => localStorage.removeItem(lock), 60_000);
  } catch {
    /* noop */
  }
  return true;
}

export function startReminders(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let mirrored = '';

  const current = (now?: number) => {
    const { todos, pomodoro } = useData.getState();
    return collectReminders(todos, pomodoro, now);
  };

  const mirror = () => {
    if (!isExtension) return;
    const list = useSettings.getState().notify ? current() : [];
    const json = JSON.stringify(list);
    if (json === mirrored) return;
    mirrored = json;
    void chrome.storage.local.set({ [REMINDERS_KEY]: list });
  };

  const schedule = () => {
    clearTimeout(timer);
    // 番茄钟的结算、提示音和页内提示由 useFocusClock 负责
    const next = current().find((r) => r.id !== 'pomodoro');
    if (!next) return;
    timer = setTimeout(
      () => {
        if (Date.now() >= next.at)
          for (const r of current(next.at - 1)) {
            if (r.id === 'pomodoro' || r.at > Date.now()) continue;
            if (document.visibilityState === 'visible')
              useUI.getState().toast(t('todo.reminder', { text: r.body }));
            if (!isExtension && claim(r)) void notifyFromPage(r.title, r.body);
          }
        schedule();
      },
      Math.min(MAX_SLEEP, Math.max(0, next.at - Date.now())),
    );
  };

  const refresh = () => {
    mirror();
    schedule();
  };
  const offData = useData.subscribe((s, p) => {
    if (s.todos !== p.todos || s.pomodoro !== p.pomodoro) refresh();
  });
  const offSettings = useSettings.subscribe((s, p) => {
    if (s.notify !== p.notify || s.language !== p.language) refresh();
  });
  refresh();
  return () => {
    clearTimeout(timer);
    offData();
    offSettings();
  };
}
