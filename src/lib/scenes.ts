export type SceneRule = { days: 'all' | 'weekdays' | 'weekend'; time: string; groupId: string };

export function validScene(rule: SceneRule) {
  return (
    !!rule &&
    typeof rule.groupId === 'string' &&
    !!rule.groupId &&
    ['all', 'weekdays', 'weekend'].includes(rule.days) &&
    typeof rule.time === 'string' &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(rule.time)
  );
}

/** 只考虑本地当天的规则。时间相同时优先更具体的日期范围。 */
export function scheduledScene(now: Date, rules: SceneRule[], groups: { id: string }[]) {
  const day = now.getDay() === 0 || now.getDay() === 6 ? 'weekend' : 'weekdays';
  const time = now.toTimeString().slice(0, 5);
  let best: SceneRule | undefined;
  for (const rule of rules) {
    if (
      (rule.days !== 'all' && rule.days !== day) ||
      rule.time > time ||
      !groups.some((g) => g.id === rule.groupId)
    )
      continue;
    if (!best || rule.time > best.time || (rule.time === best.time && rule.days === day))
      best = rule;
  }
  return best;
}
