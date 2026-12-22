/** 使用浏览器内置的 Translator API，在本机翻译。没有这个接口时由用户选择网站打开。 */
import { create } from 'zustand';
import { getLang, locale } from '@/i18n';
import { defineConfig } from '../define';

export const LANGS = [
  'zh',
  'zh-Hant',
  'en',
  'ja',
  'ko',
  'fr',
  'de',
  'es',
  'pt',
  'it',
  'ru',
  'ar',
  'th',
  'vi',
  'id',
] as const;
export type Lang = (typeof LANGS)[number];
export interface TranslateConfig {
  from: Lang | 'auto';
  to: Lang;
}

const isLang = (x: unknown): x is Lang => LANGS.includes(x as Lang);
const initial = (): TranslateConfig => ({ from: 'auto', to: getLang() === 'zh' ? 'zh' : 'en' });

export const translateConfig = defineConfig<TranslateConfig>({
  kind: 'translate',
  scope: 'shared',
  initial,
  read: (raw) => {
    const x = raw as Partial<TranslateConfig> | null;
    if (!x || !isLang(x.to)) return null;
    // 两边选了同一种语言时没有意义，改回自动识别
    return { to: x.to, from: isLang(x.from) && x.from !== x.to ? x.from : 'auto' };
  },
});

/** 改其中一边。与另一边相同时，两边对调 */
export function changeLang(c: TranslateConfig, next: Partial<TranslateConfig>): TranslateConfig {
  const merged = { ...c, ...next };
  if (merged.from !== merged.to) return merged;
  if (next.to) return { from: c.to, to: next.to };
  return { from: merged.from, to: c.from === 'auto' ? targetFor(merged.to, merged.to) : c.from };
}

export function langName(lang: Lang): string {
  const name = new Intl.DisplayNames([locale()], { type: 'language' }).of(lang) ?? lang;
  return name[0]!.toUpperCase() + name.slice(1);
}

/** 按文字判断语言。拉丁字母的语言分不出来，返回 undefined */
export function guessLang(text: string): Lang | undefined {
  const count = (script: string) =>
    text.match(new RegExp(`\\p{Script=${script}}`, 'gu'))?.length ?? 0;
  // 日文里也有汉字，先看假名
  if (count('Hiragana') + count('Katakana')) return 'ja';
  const scores = (
    [
      ['zh', count('Han') * 2],
      ['ko', count('Hangul')],
      ['ru', count('Cyrillic')],
      ['ar', count('Arabic')],
      ['th', count('Thai')],
    ] as const
  ).toSorted((a, b) => b[1] - a[1]);
  const [lang, score] = scores[0]!;
  return score && score >= count('Latin') / 2 ? lang : undefined;
}

/** 原文已经是目标语言时换个方向，中英互译不用手动切换 */
export function targetFor(source: Lang, to: Lang): Lang {
  if (source !== to) return to;
  return to === 'en' ? (getLang() === 'zh' ? 'zh' : 'es') : 'en';
}

interface Monitor {
  addEventListener: (type: 'downloadprogress', fn: (e: { loaded: number }) => void) => void;
}
interface BrowserTranslator {
  translate: (text: string) => Promise<string>;
}
interface BrowserAI {
  Translator?: {
    availability: (pair: object) => Promise<string>;
    create: (options: object) => Promise<BrowserTranslator>;
  };
  LanguageDetector?: {
    create: () => Promise<{
      detect: (text: string) => Promise<{ detectedLanguage: string; confidence: number }[]>;
    }>;
  };
}
const ai = globalThis as BrowserAI;

type Detector = Awaited<ReturnType<NonNullable<BrowserAI['LanguageDetector']>['create']>>;
let detector: Promise<Detector> | undefined;

async function detect(text: string): Promise<Lang> {
  const guess = guessLang(text);
  if (guess) return guess;
  if (!ai.LanguageDetector) return 'en';
  detector ??= ai.LanguageDetector.create();
  detector.catch(() => (detector = undefined));
  // 首次使用要下载识别模型。等太久会错过点击后允许下载语言包的时限，先按英文处理
  const late = new Promise<never>((_, reject) => setTimeout(reject, 2500));
  try {
    const [best] = await Promise.race([detector.then((d) => d.detect(text)), late]);
    if (best && best.confidence > 0.5 && isLang(best.detectedLanguage))
      return best.detectedLanguage;
  } catch {
    /* 识别不可用时按英文处理 */
  }
  return 'en';
}

const translators = new Map<string, Promise<BrowserTranslator>>();

interface State {
  text: string;
  result: string;
  status: 'idle' | 'working' | 'unsupported' | 'unavailable' | 'failed';
  /** 语言包下载进度，0 至 100 */
  progress?: number;
  /** 译文实际的语言。原文已是目标语言时会换方向 */
  target?: Lang;
}
const empty: State = { text: '', result: '', status: 'idle' };
/** 卡片和详情共用，关闭页面后不保留 */
export const useTranslation = create<State>()(() => empty);

let run = 0;
let pause: ReturnType<typeof setTimeout>;
/** 改动原文。先留着旧译文，停下打字后自动换成新的，避免闪烁 */
export function setText(text: string, config: TranslateConfig, composing = false) {
  run++;
  clearTimeout(pause);
  const { result, target } = useTranslation.getState();
  useTranslation.setState(
    text.trim() ? { ...empty, text, result, target } : { ...empty, text },
    true,
  );
  if (!composing) pause = setTimeout(() => void translate(config, true), 500);
}

/** 需要在点击或按键事件里调用，浏览器才允许下载语言包 */
export async function translate({ from, to }: TranslateConfig, auto = false) {
  const text = useTranslation.getState().text.trim();
  if (!text) return;
  const id = ++run;
  // 期间改了文字或重新翻译时，丢弃旧结果
  const set = (state: Partial<State>) => {
    if (id === run) useTranslation.setState(state);
  };
  if (!ai.Translator) return set({ status: auto ? 'idle' : 'unsupported', result: '' });
  if (!auto) set({ status: 'working', result: '', progress: undefined });
  try {
    const sourceLanguage = from === 'auto' ? await detect(text) : from;
    const pair = { sourceLanguage, targetLanguage: targetFor(sourceLanguage, to) };
    const key = Object.values(pair).join('>');
    if (!translators.has(key)) {
      const availability = await ai.Translator.availability(pair);
      // 停下打字时的自动翻译只用现成的语言包，不擅自下载
      if (auto && availability !== 'available') return set({ result: '' });
      if (availability === 'unavailable') return set({ status: 'unavailable' });
      const created = ai.Translator.create({
        ...pair,
        monitor: (m: Monitor) =>
          m.addEventListener('downloadprogress', (e) => {
            const progress = Math.round(e.loaded * 100);
            set({ progress: progress < 100 ? progress : undefined });
          }),
      });
      translators.set(key, created);
      created.catch(() => translators.delete(key));
    }
    const result = await (await translators.get(key)!).translate(text);
    set({ status: 'idle', result, progress: undefined, target: pair.targetLanguage });
  } catch (e) {
    console.warn('[Perch] 翻译失败', e);
    set({ status: auto ? 'idle' : 'failed', result: '', progress: undefined });
  }
}

/** 由用户点击打开，文字随网址发给对方网站 */
export const SITES: { name: string; url: (text: string, to: Lang) => string }[] = [
  {
    name: 'Google',
    url: (text, to) =>
      `https://translate.google.com/?sl=auto&tl=${{ zh: 'zh-CN', 'zh-Hant': 'zh-TW' }[to as string] ?? to}&op=translate&text=${text}`,
  },
  {
    name: 'Bing',
    url: (text, to) =>
      `https://www.bing.com/translator?to=${to === 'zh' ? 'zh-Hans' : to}&text=${text}`,
  },
  {
    name: 'DeepL',
    url: (text, to) => `https://www.deepl.com/translator#auto/${to.toLowerCase()}/${text}`,
  },
];
export const siteUrl = (
  site: (typeof SITES)[number],
  text: string,
  { from, to }: TranslateConfig,
) =>
  site.url(
    encodeURIComponent(
      // 截断可能留下半个表情，直接编码会抛错
      text
        .trim()
        .slice(0, 1500)
        .replace(/[\ud800-\udfff]/gu, ''),
    ),
    targetFor(from === 'auto' ? (guessLang(text) ?? 'en') : from, to),
  );
