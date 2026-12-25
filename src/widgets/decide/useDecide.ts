import { useEffect, useRef, useState } from 'react';
import { useWidgetConfig } from '../useWidgetConfig';
import { choose, decideConfig } from './data';

const STEPS = 12;

/** 结果一开始就定好，动画只是快速翻过几个选项。开了「减少动态效果」时直接显示结果 */
export function useDecide(id: string) {
  const [config, set] = useWidgetConfig(decideConfig, id);
  const [rolling, setRolling] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const roll = () => {
    const result = choose(config);
    if (rolling !== undefined || config.items.length < 2 || !result) return;
    set((prev) => ({ ...prev, last: result }));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const start = Math.floor(Math.random() * config.items.length);
    const step = (i: number) => {
      if (i === STEPS) return setRolling(undefined);
      setRolling(config.items[(start + i) % config.items.length]);
      timer.current = setTimeout(() => step(i + 1), 40 + i * 9);
    };
    step(0);
  };
  return { config, set, roll, rolling };
}
