import { expect, it } from 'vitest';
import { changeLang, guessLang, siteUrl, SITES, targetFor, translateConfig } from './data';

it('guesses the language from its script', () => {
  expect(guessLang('今天天气不错')).toBe('zh');
  expect(guessLang('今日はいい天気')).toBe('ja');
  expect(guessLang('오늘 날씨')).toBe('ko');
  expect(guessLang('Привет')).toBe('ru');
  expect(guessLang('hello world')).toBeUndefined();
  // 夹杂少量其他文字时看主要内容
  expect(guessLang('打开 Chrome 浏览器')).toBe('zh');
  expect(guessLang('The word 中 means middle in the Chinese language')).toBeUndefined();
  expect(guessLang('123 !?')).toBeUndefined();
});

it('switches direction when the text is already in the target language', () => {
  expect(targetFor('en', 'zh')).toBe('zh');
  expect(targetFor('zh', 'zh')).toBe('en');
  expect(targetFor('en', 'en')).not.toBe('en');
});

it('encodes text for other sites, even with broken characters', () => {
  for (const site of SITES) {
    const url = siteUrl(site, '你好 & #1\ud800', { from: 'auto', to: 'zh' });
    expect(new URL(url).href).toContain(encodeURIComponent('你好 & #1'));
  }
});

it('never keeps the same language on both sides', () => {
  expect(translateConfig.read({ from: 'zh', to: 'zh' })).toEqual({ from: 'auto', to: 'zh' });
  expect(changeLang({ from: 'en', to: 'zh' }, { to: 'en' })).toEqual({ from: 'zh', to: 'en' });
  expect(changeLang({ from: 'en', to: 'zh' }, { from: 'zh' })).toEqual({ from: 'zh', to: 'en' });
  expect(changeLang({ from: 'auto', to: 'zh' }, { from: 'zh' })).toEqual({ from: 'zh', to: 'en' });
  expect(changeLang({ from: 'auto', to: 'zh' }, { to: 'ja' })).toEqual({ from: 'auto', to: 'ja' });
});
