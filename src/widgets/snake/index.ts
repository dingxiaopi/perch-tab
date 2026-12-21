import { Worm } from 'lucide-react';
import { defineWidget } from '../define';
import { snakeConfig } from './data';
import { t } from './messages';

export default defineWidget({
  kind: 'snake',
  category: 'games',
  icon: Worm,
  tint: 'linear-gradient(135deg,#6fb27c,#c5e6b4)',
  sizes: ['2x2', '4x2'],
  defaultSize: '2x2',
  sample: true,
  standalone: true,
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  panelWidth: 560,
  config: snakeConfig,
});
