import { KeyRound } from 'lucide-react';
import { defineWidget } from '../define';
import { passwordConfig } from './data';
import { t } from './messages';

export default defineWidget({
  kind: 'password',
  category: 'tools',
  icon: KeyRound,
  tint: 'linear-gradient(135deg,#7b4fc9,#d3b5f5)',
  sizes: ['2x2', '4x2'],
  defaultSize: '2x2',
  sample: true,
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  standalone: true,
  config: passwordConfig,
});
