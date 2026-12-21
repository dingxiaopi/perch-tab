import { Headphones } from 'lucide-react';
import { defineWidget } from '../define';
import { ambientConfig } from './data';
import { t } from './messages';

export default defineWidget({
  kind: 'ambient',
  category: 'efficiency',
  icon: Headphones,
  tint: 'linear-gradient(135deg,#5b7fb8,#b4c9e6)',
  sizes: ['2x2', '4x2'],
  defaultSize: '2x2',
  sample: true,
  standalone: true,
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  panelWidth: 560,
  config: ambientConfig,
});
