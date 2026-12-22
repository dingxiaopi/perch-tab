import { Calculator } from 'lucide-react';
import { defineWidget } from '../define';
import { t } from './messages';

export default defineWidget({
  kind: 'calculator',
  category: 'tools',
  icon: Calculator,
  tint: 'linear-gradient(135deg,#d98324,#f7cf8b)',
  sizes: ['2x2', '2x4'],
  defaultSize: '2x2',
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  panelWidth: 400,
  standalone: true,
});
