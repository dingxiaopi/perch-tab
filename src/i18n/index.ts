/**
 * 多语言。
 *
 * - zh.ts 是唯一的词条来源；en.ts 的类型由它推导，漏翻译一条就编译不过。
 * - `t(key, vars)` 在调用时读取当前语言，组件里直接用即可；
 *   切换语言时 App 以语言为 key 重新挂载（界面状态在 zustand 里，不会丢）。
 * - 插值：`{name}` → vars.name。
 */
import { en } from './en';
import { zh, type Messages } from './zh';

export type Lang = 'zh' | 'en';
export type LangSetting = 'auto' | Lang;
export type MessageKey = keyof Messages;

const DICTS: Record<Lang, Messages> = { zh, en };

/** 浏览器语言 → 界面语言（中文变体都用中文，其余用英文） */
export function detectLang(languages: readonly string[] = navigatorLanguages()): Lang {
  return languages.some((l) => /^zh\b/i.test(l)) ? 'zh' : 'en';
}

function navigatorLanguages(): readonly string[] {
  if (typeof navigator === 'undefined') return ['zh-CN'];
  return navigator.languages?.length ? navigator.languages : [navigator.language];
}

export function resolveLang(setting: LangSetting | undefined): Lang {
  return setting === 'zh' || setting === 'en' ? setting : detectLang();
}

/**
 * 启动时的语言：直接读本地存储里的设置。
 * 种子数据（默认分组、示例待办）在 store 创建时生成，那时设置 store 可能还没就绪。
 */
function initialLang(): Lang {
  try {
    const raw = localStorage.getItem('lifetab:settings');
    const setting = raw
      ? (JSON.parse(raw) as { state?: { language?: LangSetting } }).state?.language
      : undefined;
    return resolveLang(setting);
  } catch {
    return detectLang();
  }
}

let current: Lang = initialLang();

export const getLang = () => current;

export function setLang(lang: Lang) {
  current = lang;
  if (typeof document !== 'undefined')
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
}

export function t(key: MessageKey, vars?: Record<string, string | number>): string {
  const msg = DICTS[current][key] ?? zh[key] ?? key;
  return interpolate(msg, vars);
}

/** 把 {name} 换成 vars.name，没有对应值的保持原样 */
export function interpolate(msg: string, vars?: Record<string, string | number>): string {
  return vars
    ? msg.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))
    : msg;
}

/** 当前语言的区域设置（日期格式化等） */
export const locale = () => (current === 'zh' ? 'zh-CN' : 'en-US');
