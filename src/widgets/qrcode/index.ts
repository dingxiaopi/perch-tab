import { QrCode } from 'lucide-react';
import { defineWidget } from '../define';
import { qrConfig } from './data';
import { t } from './messages';

export default defineWidget({
  kind: 'qrcode',
  category: 'tools',
  icon: QrCode,
  tint: 'linear-gradient(135deg,#3d4657,#9fb0c8)',
  sizes: ['2x2', '4x2'],
  defaultSize: '2x2',
  sample: true,
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  panelWidth: 640,
  standalone: true,
  // 有自己的配色，底色要保证能扫
  skins: false,
  surfaces: [],
  config: qrConfig,
});
