import { NotebookPen } from 'lucide-react';
import { defineWidget } from '../define';
import { reviewConfig } from './data';
import { t } from './messages';

export default defineWidget({
  kind: 'review',
  category: 'efficiency',
  icon: NotebookPen,
  tint: 'linear-gradient(135deg,#2f8f83,#8fd0b0)',
  sizes: ['2x2', '4x2'],
  defaultSize: '4x2',
  sample: true,
  panelWidth: 640,
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  config: reviewConfig,
  // 汇总的都是公共数据，小结也只有一份，不放到桌面也能搜索打开
  standalone: true,
});
