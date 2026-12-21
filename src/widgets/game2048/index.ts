import { Grid2x2 } from 'lucide-react';
import { defineWidget } from '../define';
import { gameConfig } from './data';
import { t } from './messages';

export default defineWidget({
  kind: 'game2048',
  category: 'games',
  icon: Grid2x2,
  tint: 'linear-gradient(135deg,#e0a15f,#f6dcae)',
  sizes: ['2x2', '4x2'],
  defaultSize: '2x2',
  sample: true,
  standalone: true,
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  panelWidth: 440,
  config: gameConfig,
});
