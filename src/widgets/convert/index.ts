import { Ruler } from 'lucide-react';
import { defineWidget } from '../define';
import { convertConfig } from './data';
import { t } from './messages';

export default defineWidget({
  kind: 'convert',
  category: 'tools',
  icon: Ruler,
  tint: 'linear-gradient(135deg,#1f9287,#9be0cf)',
  sizes: ['2x2', '4x2'],
  defaultSize: '2x2',
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  standalone: true,
  config: convertConfig,
});
