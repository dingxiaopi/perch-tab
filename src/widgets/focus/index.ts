import { Flame } from 'lucide-react';
import { defineWidget } from '../define';
import { t } from './messages';

export default defineWidget({
  kind: 'focus',
  category: 'efficiency',
  icon: Flame,
  tint: 'linear-gradient(135deg,#c9503f,#f5a07a)',
  sizes: ['2x2', '4x2'],
  defaultSize: '4x2',
  sample: true,
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  // 专注记录所有卡片共用，不放到桌面也能搜索打开
  standalone: true,
});
