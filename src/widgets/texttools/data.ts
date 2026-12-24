import { create } from 'zustand';
import { defineConfig } from '../define';
import { OPS, type Op } from './transform';

export interface TextConfig {
  op: Op;
}
/** 只记住选中的工具。粘贴的内容可能含令牌等隐私，不写入存储 */
export const textConfig = defineConfig<TextConfig>({
  kind: 'texttools',
  scope: 'shared',
  initial: () => ({ op: 'format' }),
  read: (raw) => {
    const op = (raw as Partial<TextConfig> | null)?.op;
    return OPS.includes(op!) ? { op: op! } : null;
  },
});

export const MAX_TEXT = 200_000;
/** 卡片和详情共用，关闭页面后不保留 */
export const useText = create<{ text: string }>()(() => ({ text: '' }));
export const setText = (text: string) => useText.setState({ text });
