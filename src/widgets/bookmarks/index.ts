import { BookMarked } from 'lucide-react';
import { defineWidget } from '../define';
import { bookmarksConfig } from './data';
import { t } from './messages';

export default defineWidget({
  kind: 'bookmarks',
  category: 'efficiency',
  icon: BookMarked,
  tint: 'linear-gradient(135deg,#c08a3e,#ecd3a0)',
  sizes: ['2x2', '4x2', '2x4', '4x4'],
  defaultSize: '2x4',
  sample: true,
  extensionOnly: true,
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  config: bookmarksConfig,
});
