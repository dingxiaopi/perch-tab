import { create } from 'zustand';
import { useEffect } from 'react';
import { readStale, writeCache } from '@/lib/hooks';
import { getLang, t } from '@/i18n';
import { useUI } from '@/store/ui';
import type { Quote } from '@/store/data';

// 随扩展分发古诗词原文和栖点原创短句。收藏由用户数据仓库独立保存。
const LOCAL: Quote[] = [
  { text: '山中何事？松花酿酒，春水煎茶。', who: '张可久' },
  { text: '行到水穷处，坐看云起时。', who: '王维' },
  { text: '竹杖芒鞋轻胜马，谁怕？一蓑烟雨任平生。', who: '苏轼' },
  { text: '水晶帘动微风起，满架蔷薇一院香。', who: '高骈' },
  { text: '海上生明月，天涯共此时。', who: '张九龄' },
  { text: '小楼一夜听春雨，深巷明朝卖杏花。', who: '陆游' },
  { text: '醉后不知天在水，满船清梦压星河。', who: '唐温如' },
  { text: '采菊东篱下，悠然见南山。', who: '陶渊明' },
  { text: '我见青山多妩媚，料青山见我应如是。', who: '辛弃疾' },
  { text: '星垂平野阔，月涌大江流。', who: '杜甫' },
  { text: '绿蚁新醅酒，红泥小火炉。', who: '白居易' },
  { text: '落霞与孤鹜齐飞，秋水共长天一色。', who: '王勃' },
  { text: '清风徐来，水波不兴。', who: '苏轼' },
  { text: '相看两不厌，只有敬亭山。', who: '李白' },
  { text: '有约不来过夜半，闲敲棋子落灯花。', who: '赵师秀' },
  { text: '莫道桑榆晚，为霞尚满天。', who: '刘禹锡' },
  { text: '明月松间照，清泉石上流。', who: '王维' },
  { text: '山重水复疑无路，柳暗花明又一村。', who: '陆游' },
  { text: '疏影横斜水清浅，暗香浮动月黄昏。', who: '林逋' },
  { text: '春风得意马蹄疾，一日看尽长安花。', who: '孟郊' },
];
const LOCAL_EN: Quote[] = [
  'Give your next idea a little room to land.',
  'A blank page is a good place to ask a better question.',
  'Leave a little daylight between your plans.',
  'Start with the part you keep thinking about.',
  'Even a rough sketch gives tomorrow a place to begin.',
  'Let the kettle boil while the idea settles.',
  'Take a walk long enough to forget the clock.',
  'Save a little curiosity for the familiar.',
  'A quiet hour can hold a whole first draft.',
  'Look up. The sky has changed since you last checked.',
  'One small promise kept makes a good morning.',
  'Write down the thought that followed you home.',
].map((text) => ({ text, who: 'Perch' }));

const zhMode = () => getLang() === 'zh';
const pool = () => (zhMode() ? LOCAL : LOCAL_EN);

export function byline(q: Quote) {
  const author = [q.who, q.from && (zhMode() ? `《${q.from}》` : q.from)].filter(Boolean).join(' ');
  return author ? (zhMode() ? '—— ' : '— ') + author : '';
}

export async function copyQuote(q: Quote) {
  try {
    await navigator.clipboard.writeText([q.text, byline(q)].filter(Boolean).join(' '));
    useUI.getState().toast(t('common.copied'));
  } catch {
    useUI.getState().toast(t('menu.copyFailed'));
  }
}

// 历史仅保留在当前标签页，卡片和详情共用同一位置，收藏另存。
interface Session {
  items: Quote[];
  index: number;
}
const sessions = create<Record<string, Session>>(() => ({}));
function draw(current?: Quote) {
  const key = 'lifetab:quote-local:' + getLang();
  const items = pool();
  const last = readStale<number>(key);
  let index =
    last !== null && Number.isSafeInteger(last) && last >= 0 ? (last + 1) % items.length : 0;
  if (items[index]!.text === current?.text) index = (index + 1) % items.length;
  writeCache(key, index);
  return items[index]!;
}

function append(session: Session, quote: Quote): Session {
  const items = [...session.items.slice(0, session.index + 1), quote].slice(-30);
  return { items, index: items.length - 1 };
}
export function useQuote(id: string, preview = false) {
  const key = getLang() + '-' + id;
  const session = sessions((s) => s[key]) ?? { items: [pool()[0]!], index: 0 };
  useEffect(() => {
    if (!preview && !id.startsWith('preview-') && !sessions.getState()[key])
      sessions.setState({ [key]: { items: [draw()], index: 0 } });
  }, [key, preview, id]);
  const q = session.items[session.index]!;
  return {
    q,
    canGoBack: session.index > 0,
    next: () =>
      sessions.setState({
        [key]:
          session.index < session.items.length - 1
            ? { ...session, index: session.index + 1 }
            : append(session, draw(q)),
      }),
    previous: () => {
      if (session.index > 0) sessions.setState({ [key]: { ...session, index: session.index - 1 } });
    },
    show: (quote: Quote) => {
      if (quote.text !== q.text) sessions.setState({ [key]: append(session, quote) });
    },
  };
}
