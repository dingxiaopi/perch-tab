/** 待办的子任务：校验、进度，以及从粘贴的清单里拆出多条。 */
export interface TodoStep {
  id: string;
  text: string;
  done: boolean;
}

/** 没有子任务时统一为 undefined，避免同步时把空列表当成一处改动 */
export function readSteps(raw: unknown): TodoStep[] | undefined {
  if (!Array.isArray(raw)) return;
  const seen = new Set<string>();
  const steps = raw.flatMap((x: Partial<TodoStep> | null): TodoStep[] => {
    if (typeof x?.id !== 'string' || typeof x.text !== 'string' || !x.text.trim()) return [];
    if (!x.id || seen.has(x.id)) return [];
    seen.add(x.id);
    return [{ id: x.id, text: x.text, done: x.done === true }];
  });
  return steps.length ? steps : undefined;
}

export function stepCount(todo: { steps?: TodoStep[] }) {
  if (!todo.steps?.length) return;
  return { done: todo.steps.filter((x) => x.done).length, total: todo.steps.length };
}

/** 粘贴的清单每行一条，去掉行首的项目符号、序号和勾选框 */
export function splitSteps(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) =>
      line
        .trim()
        .replace(/^(?:[-*•·]\s+|\d{1,2}(?:[.)]\s+|、\s*))/, '')
        .replace(/^\[[ xX]?\]\s*/, '')
        .trim(),
    )
    .filter(Boolean);
}
