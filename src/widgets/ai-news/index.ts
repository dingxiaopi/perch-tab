import { Sparkles } from 'lucide-react';
import { defineWidget } from '../define';
import { t } from './messages';

export default defineWidget({
  kind: 'ai-news',
  category: 'info',
  icon: Sparkles,
  tint: 'linear-gradient(135deg,#5a4fcf,#b9a2ee)',
  sizes: ['2x2', '4x2', '2x4', '4x4'],
  defaultSize: '4x2',
  sample: true,
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  panelWidth: 720,
  standalone: true,
  // 对外商业使用需先取得书面授权，见 docs/API-COSTS.md
  network: [
    {
      origin: 'https://aihot.news',
      purpose: '按所选栏目和界面语言读取 AI 资讯',
      credit: 'AIHOT',
    },
  ],
});
