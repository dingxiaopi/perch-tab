import { useMemo } from 'react';
import { heatDays, type FocusLog } from '@/lib/focusStats';
import { useData } from '@/store/data';

/** 固定的示例，深浅看起来像真实记录 */
const SAMPLE = [50, 75, 25, 0, 100, 160, 0, 25, 50, 125, 75, 0, 50, 0, 175, 25, 100];

export function useFocusLog(today: Date, preview?: boolean): FocusLog {
  const log = useData((s) => s.focusLog);
  return useMemo(
    () =>
      preview
        ? Object.fromEntries(
            heatDays(today, 16, true)
              .toReversed()
              .map((x, i) => {
                const minutes = SAMPLE[i % SAMPLE.length]!;
                return [x.day, { minutes, count: Math.round(minutes / 25) }];
              }),
          )
        : log,
    [log, preview, today],
  );
}
