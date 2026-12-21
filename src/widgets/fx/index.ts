import { Coins } from 'lucide-react';
import { defineWidget } from '../define';
import { t } from './messages';

export default defineWidget({
  kind: 'fx',
  category: 'info',
  icon: Coins,
  tint: 'linear-gradient(135deg,#8d987b,#d5cc9c)',
  sizes: ['2x2', '4x2', '2x4'],
  defaultSize: '2x2',
  sample: true,
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  network: [
    {
      origin: 'https://api.frankfurter.dev',
      purpose: '按所选基准货币读取参考汇率',
      credit: 'Frankfurter / European Central Bank',
    },
  ],
});
