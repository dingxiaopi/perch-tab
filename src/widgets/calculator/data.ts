import { create } from 'zustand';
import { calculate } from '@/lib/quickActions';

export interface CalcState {
  expr: string;
  /** expr 是刚算出的结果：接着输数字会重新开始，输运算符则继续算 */
  done: boolean;
  error: boolean;
  history: { expr: string; result: string }[];
}
export const blank: CalcState = { expr: '', done: false, error: false, history: [] };
const MAX_LENGTH = 60;

export type Key = string;
/** 按下一个键后的状态。键名：0-9 . + - × ÷ % ( ) = C ⌫ */
export function press(s: CalcState, key: Key): CalcState {
  if (key === 'C') return { ...s, expr: '', done: false, error: false };
  if (key === '⌫')
    return { ...s, expr: s.done ? '' : s.expr.slice(0, -1), done: false, error: false };
  if (key === '=') {
    if (!s.expr || s.done) return s;
    const plain = /^-?\d*\.?\d+$/.test(s.expr);
    const result = plain ? String(Number(s.expr)) : calculate(s.expr);
    if (result === null) return { ...s, error: true };
    return {
      expr: result,
      done: true,
      error: false,
      history: plain ? s.history : [{ expr: s.expr, result }, ...s.history].slice(0, 8),
    };
  }
  if (!/^[\d.+\-×÷%()]$/.test(key)) return s;
  const operator = /[+\-×÷%]/.test(key);
  const base = s.done && !operator ? '' : s.expr;
  // 连按两个运算符时以后一个为准，负号除外
  const expr =
    /[+×÷]/.test(key) || (key === '-' && /[+-]$/.test(base))
      ? base.replace(/[+\-×÷]+$/, '') + key
      : base + key;
  if (expr.length > MAX_LENGTH || /^[+×÷%]/.test(expr)) return s;
  return { ...s, expr, done: false, error: false };
}

/** 键盘按键 → 计算器按键 */
export const fromKeyboard = (key: string): Key | undefined =>
  ({ '*': '×', '/': '÷', Enter: '=', Backspace: '⌫', Delete: 'C' })[key] ??
  (/^[\d.+\-%()=]$/.test(key) ? key : undefined);

/** 卡片和详情共用，关闭页面后不保留 */
export const useCalculator = create<CalcState>()(() => blank);
export const pressKey = (key: Key) => useCalculator.setState((s) => press(s, key));
export const reuseResult = (expr: string) =>
  useCalculator.setState({ expr, done: true, error: false });
