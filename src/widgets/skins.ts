import type { WidgetSkin } from '@/store/types';

/** 统一深色底，保证卡片上白字及次要文字的对比度。 */
export const SKINS: Record<WidgetSkin, string> = {
  night:
    'radial-gradient(ellipse at top right,#4362a8,transparent 72%), linear-gradient(145deg,#1b254d,#0a1327)',
  lagoon:
    'radial-gradient(ellipse at 100% 0%,#21877b,transparent 72%), linear-gradient(135deg,#174d56,#072c38)',
  berry:
    'radial-gradient(ellipse at 95% 10%,#b4416a,transparent 70%), linear-gradient(145deg,#712754,#321735)',
  ember:
    'radial-gradient(ellipse at 90% 0%,#b65b32,transparent 70%), linear-gradient(135deg,#843d35,#3b2129)',
  iris: 'radial-gradient(ellipse at 95% 0%,#8662c0,transparent 75%), linear-gradient(145deg,#493482,#241d47)',
  slate:
    'radial-gradient(ellipse at 100% 0%,#56667a,transparent 76%),linear-gradient(135deg,#323c4c,#151922)',
};

export function skinStyle(skin?: WidgetSkin) {
  return skin ? { ['--w-skin' as string]: SKINS[skin] } : {};
}
