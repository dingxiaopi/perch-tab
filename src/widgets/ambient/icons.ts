import { AudioLines, CloudRain, Flame, MoonStar, Waves, Wind, type LucideIcon } from 'lucide-react';
import type { Sound } from './data';

export const ICONS: Record<Sound, LucideIcon> = {
  rain: CloudRain,
  waves: Waves,
  wind: Wind,
  fire: Flame,
  night: MoonStar,
  brown: AudioLines,
};
