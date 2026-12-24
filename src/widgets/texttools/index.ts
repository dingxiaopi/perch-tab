import { Braces } from 'lucide-react';
import { defineWidget } from '../define';
import { textConfig } from './data';
import { t } from './messages';

export default defineWidget({
  kind: 'texttools',
  category: 'tools',
  icon: Braces,
  tint: 'linear-gradient(135deg,#0f6e84,#8fd6df)',
  sizes: ['2x2', '4x2'],
  defaultSize: '4x2',
  sample: true,
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  panelWidth: 680,
  standalone: true,
  config: textConfig,
});
