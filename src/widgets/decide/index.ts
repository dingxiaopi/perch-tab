import { Dices } from 'lucide-react';
import { defineWidget } from '../define';
import { decideConfig } from './data';
import { t } from './messages';

export default defineWidget({
  kind: 'decide',
  category: 'tools',
  icon: Dices,
  tint: 'linear-gradient(135deg,#d9694f,#f7c479)',
  sizes: ['2x2', '4x2'],
  defaultSize: '2x2',
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  config: decideConfig,
});
