import { ListChecks } from 'lucide-react';
import { defineWidget } from '../define';
import { habitConfig } from './data';
import { t } from './messages';

export default defineWidget({
  kind: 'habit',
  category: 'efficiency',
  icon: ListChecks,
  tint: 'linear-gradient(135deg,#5aa58c,#b7dcc4)',
  sizes: ['2x2', '4x2', '2x4'],
  defaultSize: '2x2',
  sample: true,
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  panelWidth: 560,
  config: habitConfig,
});
