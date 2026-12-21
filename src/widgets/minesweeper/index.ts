import { Bomb } from 'lucide-react';
import { defineWidget } from '../define';
import { gameConfig } from './data';
import { t } from './messages';

export default defineWidget({
  kind: 'minesweeper',
  category: 'games',
  icon: Bomb,
  tint: 'linear-gradient(135deg,#7398d4,#c3d7f3)',
  sizes: ['2x2', '4x2'],
  defaultSize: '2x2',
  sample: true,
  standalone: true,
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  panelWidth: 640,
  config: gameConfig,
});
