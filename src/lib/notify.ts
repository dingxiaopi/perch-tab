/**
 * 系统通知：网页版用 Notification，插件版用 chrome.notifications（由后台脚本发出，
 * 关掉所有新标签页也能提醒）。权限只在用户点击「开启提醒」时申请。
 */
import { t } from '@/i18n';
import { useSettings } from '@/store/settings';
import { useUI } from '@/store/ui';
import { isExtension } from './utils';

const ASKED = 'lifetab:notify-asked';

export const notifySupported = () => isExtension || 'Notification' in globalThis;

async function hasPermission(): Promise<boolean> {
  if (isExtension) return chrome.permissions.contains({ permissions: ['notifications'] });
  return 'Notification' in globalThis && Notification.permission === 'granted';
}

/** 必须在点击事件里直接调用，否则浏览器会拒绝弹出授权 */
export async function enableNotify(): Promise<boolean> {
  let ok = false;
  try {
    if (isExtension) ok = await chrome.permissions.request({ permissions: ['notifications'] });
    else if ('Notification' in globalThis)
      ok = (await Notification.requestPermission()) === 'granted';
  } catch {
    ok = false;
  }
  useSettings.getState().set('notify', ok);
  useUI.getState().toast(t(ok ? 'notify.on' : 'notify.denied'));
  return ok;
}

export const notifyReady = async () => useSettings.getState().notify && (await hasPermission());

/** 网页版发通知；插件版由后台统一发，避免同一件事提醒两次 */
export async function notifyFromPage(title: string, body: string) {
  if (isExtension || !(await notifyReady())) return;
  try {
    new Notification(title, { body, icon: import.meta.env.BASE_URL + 'icon.svg' });
  } catch {
    /* Android 版 Chrome 不支持页面直接构造通知 */
  }
}

/** 第一次用到计时或定时待办时，问一次要不要提醒；之后只能从设置里开 */
export function suggestNotify() {
  if (useSettings.getState().notify || !notifySupported()) return;
  try {
    if (localStorage.getItem(ASKED)) return;
    localStorage.setItem(ASKED, '1');
  } catch {
    return;
  }
  useUI.getState().toast(t('notify.ask'), { label: t('notify.enable'), run: enableNotify });
}
