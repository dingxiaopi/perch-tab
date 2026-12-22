/** Arithmetic only. Do not interpret input as source code. */
export function calculate(text: string): string | null {
  if (text.length > 120 || !/[+*/×÷-]/.test(text)) return null;
  const input = text.replaceAll('×', '*').replaceAll('÷', '/');
  let i = 0;
  function take(token: string) {
    while (/\s/.test(input[i] ?? '')) i++;
    if (input[i] !== token) return false;
    i++;
    return true;
  }
  function factor(): number {
    if (take('-')) return -factor();
    let n = value();
    while (take('%')) n /= 100;
    return n;
  }
  function value(): number {
    if (take('(')) {
      const n = sum();
      return take(')') ? n : NaN;
    }
    const match = /^(?:\d+(?:\.\d*)?|\.\d+)/.exec(input.slice(i));
    if (!match) return NaN;
    i += match[0].length;
    return Number(match[0]);
  }
  function product() {
    let n = factor();
    while (true) {
      if (take('*')) n *= factor();
      else if (take('/')) n /= factor();
      else return n;
    }
  }
  function sum() {
    let n = product();
    while (true) {
      if (take('+')) n += product();
      else if (take('-')) n -= product();
      else return n;
    }
  }
  const n = sum();
  return i === input.length && Number.isFinite(n) ? String(Number(n.toPrecision(14))) : null;
}
