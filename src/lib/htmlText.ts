/**
 * HTML 片段 → 纯文本，用于书签名称和拖进来的链接文字。
 * 输入来自外部：只取文字，不创建任何节点；从头到尾扫一遍，构造再奇怪的内容也不会卡住。
 * 结果是普通文本，可能含有「<」，只能按文本显示，不能再当 HTML 用。
 */

const ENTITIES = new Map([
  ['amp', '&'],
  ['lt', '<'],
  ['gt', '>'],
  ['quot', '"'],
  ['apos', "'"],
  ['nbsp', ' '],
  ['hellip', '…'],
  ['mdash', '—'],
  ['ndash', '–'],
  ['lsquo', '‘'],
  ['rsquo', '’'],
  ['ldquo', '“'],
  ['rdquo', '”'],
  ['middot', '·'],
]);

/** 还原 &amp; 这类转义；不认识的原样保留 */
export function decodeEntities(s: string): string {
  return s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (raw, hex, dec, name) => {
    if (name) return ENTITIES.get(name.toLowerCase()) ?? raw;
    const code = hex ? parseInt(hex, 16) : parseInt(dec, 10);
    // 无效编号按 HTML 规范换成替换符；直接转换会抛错，让整份文件导入失败
    const valid = code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff);
    return valid ? String.fromCodePoint(code) : '\ufffd';
  });
}

export function htmlToText(html: string): string {
  let out = '';
  let from = 0;
  // 找不到成对的引号或注释结尾后，后面不再重复查找，保证总耗时与长度成正比
  let quotes = true;
  let comments = true;

  /** 标签结束后的位置；不是标签时返回 -1 */
  const tagEnd = (start: number): number => {
    if (comments && html.startsWith('<!--', start)) {
      const end = html.indexOf('-->', start + 4);
      if (end >= 0) return end + 3;
      comments = false;
    }
    if (quotes) {
      // 属性值的引号里可以有「>」
      let quote = '';
      for (let i = start + 1; i < html.length; i++) {
        const ch = html[i]!;
        if (quote) {
          if (ch === quote) quote = '';
        } else if (ch === '"' || ch === "'") quote = ch;
        else if (ch === '>') return i + 1;
      }
      quotes = false;
    }
    return html.indexOf('>', start) + 1 || -1;
  };

  for (;;) {
    const lt = html.indexOf('<', from);
    if (lt < 0) break;
    out += html.slice(from, lt);
    // 「a < b」里的小于号不是标签
    if (!/[a-z/!?]/i.test(html[lt + 1] ?? '')) {
      out += '<';
      from = lt + 1;
      continue;
    }
    const end = tagEnd(lt);
    from = lt;
    if (end < 0) break;
    from = end;
  }
  return decodeEntities(out + html.slice(from)).trim();
}
