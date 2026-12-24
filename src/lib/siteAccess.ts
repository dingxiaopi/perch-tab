import { useEffect, useState } from 'react';
import { isExtension } from './utils';

/** Browser grants cover the host. User approval for an imported source is separate. */
export function sitePattern(input: string): string | null {
  try {
    const url = new URL(input);
    if (url.protocol !== 'https:' || url.username || url.password || url.hostname.includes('*'))
      return null;
    return 'https://' + url.hostname + '/*';
  } catch {
    return null;
  }
}

const prefix = 'lifetab:approved:';
const restored = 'lifetab:check-sources';
const change = 'perch:source-access';
export const chartsOrigin = 'https://uapis.cn/';

async function approval(input: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return prefix + sitePattern(input) + ':' + btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

export function resetApprovals() {
  localStorage.setItem(restored, '1');
  for (const key of Object.keys(localStorage))
    if (key.startsWith(prefix)) localStorage.removeItem(key);
  window.dispatchEvent(new Event(change));
}

export async function canAccess(input: string): Promise<boolean> {
  const pattern = sitePattern(input);
  if (!pattern) return false;
  try {
    if (!isExtension && (!localStorage.getItem(restored) || input === chartsOrigin)) return true;
    if (!localStorage.getItem(await approval(input))) return false;
    return !isExtension || (await chrome.permissions.contains({ origins: [pattern] }));
  } catch {
    return false;
  }
}

/** Only call on a user gesture. Never remember a denial or a URL in plain text. */
export async function allowSite(input: string): Promise<boolean> {
  const pattern = sitePattern(input);
  if (!pattern) return false;
  try {
    if (isExtension && !(await chrome.permissions.request({ origins: [pattern] }))) return false;
    localStorage.setItem(await approval(input), '1');
    window.dispatchEvent(new Event(change));
    return true;
  } catch {
    return false;
  }
}

// A same-host RSS link discovered in an approved page needs no second browser prompt.
export async function approveDiscovered(parent: string, feed: string) {
  if (sitePattern(parent) !== sitePattern(feed) || !(await canAccess(parent))) return false;
  localStorage.setItem(await approval(feed), '1');
  return true;
}

export async function revokeSite(pattern: string) {
  if (!(await chrome.permissions.remove({ origins: [pattern] }))) return false;
  for (const key of Object.keys(localStorage))
    if (key.startsWith(prefix + pattern + ':')) localStorage.removeItem(key);
  window.dispatchEvent(new Event(change));
  return true;
}

export async function fetchSource(url: string, signal: AbortSignal, source = url) {
  if (sitePattern(url) !== sitePattern(source) || !(await canAccess(source)))
    throw new Error('Site approval required');
  return fetch(url, {
    signal,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
  });
}

export function useNeedsAccess(input: string) {
  const [blocked, setBlocked] = useState('');
  useEffect(() => {
    if (!input) return;
    let revision = 0;
    const check = () => {
      const current = ++revision;
      void canAccess(input).then((ok) => {
        if (current === revision) setBlocked(ok ? '' : input);
      });
    };
    const storage = (e: StorageEvent) => {
      if (e.key?.startsWith(prefix) || e.key === restored) check();
    };
    check();
    window.addEventListener(change, check);
    window.addEventListener('storage', storage);
    if (isExtension) chrome.permissions.onRemoved.addListener(check);
    return () => {
      revision++;
      window.removeEventListener(change, check);
      window.removeEventListener('storage', storage);
      if (isExtension) chrome.permissions.onRemoved.removeListener(check);
    };
  }, [input]);
  return !!input && blocked === input;
}
