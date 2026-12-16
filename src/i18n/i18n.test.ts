import { describe, expect, it } from 'vitest';
import { en } from './en';
import { detectLang, resolveLang, setLang, t } from './index';
import { zh } from './zh';

const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('i18n', () => {
  it('every translation keeps the same placeholders', () => {
    const bad = Object.keys(zh).filter(
      (k) =>
        JSON.stringify(vars(zh[k as keyof typeof zh])) !==
        JSON.stringify(vars(en[k as keyof typeof en])),
    );
    expect(bad).toEqual([]);
  });

  it('no English string is left in Chinese', () => {
    // 宜 / 忌 是黄历术语，开启农历后才显示，保留原文
    const allowed = new Set(['cal.yi', 'cal.ji']);
    const leftovers = Object.entries(en).filter(
      ([k, v]) => !allowed.has(k) && /[\u4e00-\u9fa5]/.test(v),
    );
    expect(leftovers).toEqual([]);
  });

  it('detects the language from the browser', () => {
    expect(detectLang(['zh-TW', 'en'])).toBe('zh');
    expect(detectLang(['en-US', 'zh-CN'])).toBe('zh');
    expect(detectLang(['ja-JP', 'en-US'])).toBe('en');
    expect(resolveLang('en')).toBe('en');
  });

  it('interpolates and switches language', () => {
    setLang('en');
    expect(t('common.deletedCount', { n: 3 })).toBe('Deleted 3 items');
    setLang('zh');
    expect(t('common.deletedCount', { n: 3 })).toBe('已删除 3 项');
    expect(t('common.added', {})).toBe('已添加「{name}」');
  });
});
