import { Gauge } from 'lucide-react';
import { defineWidget } from '../define';
import { t } from './messages';

export default defineWidget({
  kind: 'progress',
  category: 'efficiency',
  icon: Gauge,
  tint: 'linear-gradient(135deg,#589890,#92bfc9)',
  sizes: ['2x2', '4x2'],
  defaultSize: '2x2',
  t,
  card: () => import('./Card'),
});
