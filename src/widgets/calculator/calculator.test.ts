import { expect, it } from 'vitest';
import { blank, fromKeyboard, press } from './data';

const type = (keys: string) => [...keys].reduce(press, blank);

it('calculates, then continues from the result or starts over', () => {
  expect(type('12+3×2=').expr).toBe('18');
  expect(type('12+3=×2=').expr).toBe('30');
  expect(type('12+3=7').expr).toBe('7');
  expect(type('0.1+0.2=').expr).toBe('0.3');
  expect(type('200×15%=').expr).toBe('30');
  expect(type('(1+2)×3=').history).toEqual([{ expr: '(1+2)×3', result: '9' }]);
});

it('replaces repeated operators but keeps a minus sign', () => {
  expect(type('5+×2').expr).toBe('5×2');
  expect(type('5×-2=').expr).toBe('-10');
  expect(type('5--2').expr).toBe('5-2');
  expect(type('+5').expr).toBe('5');
});

it('flags incomplete input and recovers', () => {
  expect(type('5+=')).toMatchObject({ expr: '5+', error: true });
  expect(type('5÷0=').error).toBe(true);
  expect(type('5+=3=')).toMatchObject({ expr: '8', error: false });
  expect(type('5=')).toMatchObject({ expr: '5', history: [] });
  expect(type('12+3=⌫').expr).toBe('');
  expect(type('12⌫').expr).toBe('1');
  expect(type('9'.repeat(80)).expr).toHaveLength(60);
});

it('maps keyboard keys', () => {
  expect(['*', '/', 'Enter', 'Backspace', '7', 'a', 'Tab'].map(fromKeyboard)).toEqual([
    '×',
    '÷',
    '=',
    '⌫',
    '7',
    undefined,
    undefined,
  ]);
});
