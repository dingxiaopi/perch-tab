/** URL 相关工具：识别、补全、取域名。 */

const TLD_RE = /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#].*)?$/i;
const IP_RE = /^(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?(?:[/?#].*)?$/;

/** 输入看起来像网址吗？（用于搜索框直达） */
export function looksLikeUrl(input: string): boolean {
  const s = input.trim();
  if (!s || /\s/.test(s)) return false;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) return true;
  if (/^localhost(?::\d+)?(?:[/?#].*)?$/i.test(s)) return true;
  return TLD_RE.test(s) || IP_RE.test(s);
}

/** 会执行脚本的协议，永远不允许出现在链接里 */
const DANGEROUS_SCHEME = /^(?:javascript|vbscript|data):/i;

/** 链接是否可以安全地放进 href / 打开 */
export function isSafeUrl(url: string): boolean {
  // 浏览器解析 URL 前会剔除控制字符和空白，这里同样处理，防止 `java\tscript:` 绕过
  // eslint-disable-next-line no-control-regex
  const s = url.replace(/[\u0000-\u0020\u007f]/g, '');
  return !!s && !DANGEROUS_SCHEME.test(s);
}

/** 补全协议；无法解析或不安全时返回 null */
export function normalizeUrl(input: string): string | null {
  const s = input.trim();
  if (!s || !isSafeUrl(s)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withScheme);
    if (!['http:', 'https:'].includes(u.protocol) && !u.protocol.endsWith('-extension:'))
      return withScheme;
    if (!u.hostname) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** 根据网址猜一个名字：github.com → GitHub 交给品牌表；否则取主域名首字母大写 */
export function guessName(url: string): string {
  const host = hostOf(url);
  if (!host) return '';
  const parts = host.split('.');
  const main = parts.length >= 2 ? parts[parts.length - 2]! : parts[0]!;
  return main.charAt(0).toUpperCase() + main.slice(1);
}

/** 用于判断「是不是同一个网址」的规范化 key：忽略协议、www、末尾斜杠和大小写 */
export function urlKey(url: string): string {
  const n = normalizeUrl(url);
  if (!n) return url.trim().toLowerCase();
  try {
    const u = new URL(n);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    const path = u.pathname.replace(/\/+$/, '');
    return `${host}${u.port ? `:${u.port}` : ''}${path}${u.search}`;
  } catch {
    return n.toLowerCase();
  }
}
