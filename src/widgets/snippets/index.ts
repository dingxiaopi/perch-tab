import { ClipboardList } from 'lucide-react';
import { defineWidget } from '../define';
import { snippetsConfig } from './data';
import { t } from './messages';

export default defineWidget({
  kind: 'snippets',
  category: 'efficiency',
  icon: ClipboardList,
  tint: 'linear-gradient(135deg,#7a6bc4,#cbbff0)',
  sizes: ['2x2', '4x2', '2x4'],
  defaultSize: '2x2',
  sample: true,
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  config: snippetsConfig,
});
