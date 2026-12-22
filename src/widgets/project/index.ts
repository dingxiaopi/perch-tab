import { PanelsTopLeft } from 'lucide-react';
import { defineWidget } from '../define';
import { cardProject, projectConfig } from './data';
import { t } from './messages';

export default defineWidget({
  kind: 'project',
  category: 'efficiency',
  icon: PanelsTopLeft,
  tint: 'linear-gradient(135deg,#2c4f9e,#5fa3b0)',
  sizes: ['2x2', '4x2', '2x4', '4x4'],
  defaultSize: '4x2',
  sample: true,
  t,
  card: () => import('./Card'),
  detail: (id) => ({ type: 'projects', projectId: cardProject(id) }),
  config: projectConfig,
});
