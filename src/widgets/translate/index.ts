import { Languages } from 'lucide-react';
import { defineWidget } from '../define';
import { translateConfig } from './data';
import { t } from './messages';

export default defineWidget({
  kind: 'translate',
  category: 'tools',
  icon: Languages,
  tint: 'linear-gradient(135deg,#2f6fd0,#8fc1f5)',
  sizes: ['2x2', '4x2'],
  defaultSize: '4x2',
  sample: true,
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  panelWidth: 640,
  standalone: true,
  config: translateConfig,
});
