import { Rss } from 'lucide-react';
import { defineWidget } from '../define';
import { rssConfig } from './data';
import { t } from './messages';

export default defineWidget({
  kind: 'rss',
  category: 'info',
  icon: Rss,
  tint: 'linear-gradient(135deg,#d9763a,#f6c08a)',
  sizes: ['2x2', '4x2', '2x4', '4x4'],
  defaultSize: '4x2',
  sample: true,
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  panelWidth: 640,
  config: rssConfig,
});
