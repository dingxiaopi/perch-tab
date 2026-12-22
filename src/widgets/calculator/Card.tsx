import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { Keypad } from './Keypad';

const GLASS =
  'radial-gradient(ellipse at 100% 100%, #e0852c70, transparent 60%), linear-gradient(160deg, #3d4050f0, #1d1e29f4)';

export default function CalculatorCard({ rows, preview }: WidgetProps) {
  return (
    <WidgetShell glass={GLASS} className="p-2.5">
      <Keypad full={rows >= 4} preview={preview} />
    </WidgetShell>
  );
}
