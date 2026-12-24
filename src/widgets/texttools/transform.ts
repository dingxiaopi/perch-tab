/** 各项文本处理，都是纯函数 */
export const OPS = ['format', 'minify', 'time', 'b64e', 'b64d', 'urle', 'urld', 'count'] as const;
export type Op = (typeof OPS)[number];

export type RowKey =
  'local' | 'utc' | 'seconds' | 'millis' | 'words' | 'chars' | 'charsNoSpace' | 'lines' | 'bytes';
export type ErrorKey = 'badJson' | 'badTime' | 'badB64' | 'notText' | 'badUrl';
export type Result =
  | { text: string }
  | { rows: { key: RowKey; value: string }[] }
  | { error: ErrorKey; line?: number; col?: number };

/**
 * 只调整空白，不改动任何值。先解析再输出会改掉超过 16 位的长数字（订单号、用户编号等），
 * 所以逐个记号重新排版。传入前必须已确认是合法 JSON。
 */
function layoutJson(source: string, pretty: boolean): string {
  const tokens = source.match(/"(?:\\.|[^"\\])*"|[{}[\],:]|[^\s{}[\],:"]+/g) ?? [];
  if (!pretty) return tokens.join('');
  const out: string[] = [];
  let depth = 0;
  const line = () => '\n' + '  '.repeat(depth);
  tokens.forEach((token, i) => {
    if (token === '{' || token === '[') {
      out.push(token);
      depth++;
      // 空的 {} 和 [] 不换行
      if (!/^[}\]]$/.test(tokens[i + 1] ?? '')) out.push(line());
    } else if (token === '}' || token === ']') {
      depth--;
      if (!/^[{[]$/.test(tokens[i - 1] ?? '')) out.push(line());
      out.push(token);
    } else if (token === ',') out.push(token, line());
    else if (token === ':') out.push(': ');
    else out.push(token);
  });
  return out.join('');
}

function json(text: string, pretty: boolean): Result {
  // 从别处复制的内容开头可能带看不见的 BOM
  const source = text.replace(/^\ufeff/, '');
  try {
    JSON.parse(source);
  } catch (e) {
    const at = /position (\d+)/.exec(String(e))?.[1];
    // 内容提前结束时没有位置，指向末尾
    const before = source.slice(0, at ? Number(at) : source.length).split('\n');
    return { error: 'badJson', line: before.length, col: before.at(-1)!.length + 1 };
  }
  return { text: layoutJson(source, pretty) };
}

const pad = (n: number, size = 2) => String(n).padStart(size, '0');

export function readTime(input: string): Date | null {
  const text = input.trim();
  let ms: number;
  if (/^-?\d{1,19}$/.test(text)) {
    const digits = text.replace('-', '').length;
    // 按位数判断单位：秒、毫秒、微秒、纳秒
    ms = Number(text) * (digits <= 11 ? 1000 : digits <= 14 ? 1 : digits <= 17 ? 1e-3 : 1e-6);
  } else {
    // 只写日期时按本地零点，否则会当成 UTC 而差几个小时
    const day = /^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?$/.exec(text);
    if (day) {
      const [y, m, d] = [Number(day[1]), Number(day[2]), Number(day[3])];
      const date = new Date(y, m - 1, d);
      return date.getMonth() === m - 1 && date.getDate() === d ? date : null;
    }
    ms = /\d{4}|\d:\d/.test(text) ? Date.parse(text) : NaN;
  }
  const date = new Date(Math.trunc(ms));
  return Number.isFinite(date.getTime()) ? date : null;
}

function time(text: string, now: Date): Result {
  const date = text.trim() ? readTime(text) : now;
  if (!date) return { error: 'badTime' };
  const local =
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  return {
    rows: [
      { key: 'local', value: local },
      { key: 'seconds', value: String(Math.floor(date.getTime() / 1000)) },
      { key: 'millis', value: String(date.getTime()) },
      { key: 'utc', value: date.toISOString() },
    ],
  };
}

function encodeBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  // 一次传入太多参数会超出调用栈
  for (let i = 0; i < bytes.length; i += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

function decodeBase64(text: string): Result {
  let binary: string;
  try {
    // 兼容网址里用的写法，以及省略的等号
    binary = atob(text.replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/'));
  } catch {
    return { error: 'badB64' };
  }
  try {
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes) };
  } catch {
    return { error: 'notText' };
  }
}

const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;

function count(text: string): Result {
  const cjk = text.match(CJK)?.length ?? 0;
  // 其余按单词计，don't 和 3.14 各算一个
  const words = text.replace(CJK, ' ').match(/[\p{L}\p{N}]+(?:['’.,\-_][\p{L}\p{N}]+)*/gu)?.length;
  const values: [RowKey, number][] = [
    ['words', cjk + (words ?? 0)],
    ['chars', Array.from(text).length],
    ['charsNoSpace', Array.from(text.replace(/\s/g, '')).length],
    ['lines', text ? text.split(/\r\n|\r|\n/).length : 0],
    ['bytes', new TextEncoder().encode(text).length],
  ];
  return { rows: values.map(([key, n]) => ({ key, value: String(n) })) };
}

/** 没有内容可处理时返回 null */
export function transform(op: Op, text: string, now: Date): Result | null {
  if (op === 'time') return time(text, now);
  if (op === 'count') return count(text);
  if (!text.trim()) return null;
  switch (op) {
    case 'format':
    case 'minify':
      return json(text, op === 'format');
    case 'b64e':
      return { text: encodeBase64(text) };
    case 'b64d':
      return decodeBase64(text);
    case 'urle':
      return { text: encodeURIComponent(text.replace(/[\ud800-\udfff]/gu, '\ufffd')) };
    case 'urld':
      try {
        return { text: decodeURIComponent(text.trim()) };
      } catch {
        return { error: 'badUrl' };
      }
  }
}
