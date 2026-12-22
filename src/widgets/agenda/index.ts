import { CalendarClock } from 'lucide-react';
import { defineWidget } from '../define';
import { t } from './messages';

export default defineWidget({
  kind: 'agenda',
  category: 'time',
  icon: CalendarClock,
  tint: 'linear-gradient(135deg,#5b6fc4,#a3b8ea)',
  sizes: ['2x2', '4x2', '2x4', '4x4'],
  defaultSize: '4x2',
  sample: true,
  t,
  card: () => import('./Card'),
  // 「今日」就是日程的完整视图，不另做一个面板
  detail: () => ({ type: 'today' }),
});
