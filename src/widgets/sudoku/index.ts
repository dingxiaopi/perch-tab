import { Grid3x3 } from 'lucide-react';
import { defineWidget } from '../define';
import { gameConfig } from './data';
import { t } from './messages';

export default defineWidget({
  kind: 'sudoku',
  category: 'games',
  icon: Grid3x3,
  tint: 'linear-gradient(135deg,#8c78dc,#cfc4f5)',
  sizes: ['2x2', '4x2'],
  defaultSize: '2x2',
  sample: true,
  standalone: true,
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  panelWidth: 700,
  config: gameConfig,
});
