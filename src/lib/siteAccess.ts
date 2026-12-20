import { isExtension } from './utils';

/** Chrome 的主机权限不区分端口和路径。禁止用户输入通配符扩大授权范围。 */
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

/** 只能由用户手势触发。拒绝或策略阻止时保留当前设置。 */
export async function allowSite(input: string): Promise<boolean> {
  if (!isExtension) return true;
  const pattern = sitePattern(input);
  if (!pattern) return false;
  try {
    return await chrome.permissions.request({ origins: [pattern] });
  } catch {
    return false;
  }
}
