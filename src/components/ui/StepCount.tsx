import { ListTree } from 'lucide-react';
import { t } from '@/i18n';
import { stepCount, type TodoStep } from '@/lib/todoSteps';
import { cn } from '@/lib/utils';

/** 子任务进度，例如 1/3。没有子任务或任务已完成时不显示 */
export function StepCount({
  todo,
  size = 11,
  className,
}: {
  todo: { done: boolean; steps?: TodoStep[] };
  size?: number;
  className?: string;
}) {
  const count = stepCount(todo);
  if (!count || todo.done) return null;
  const label = t('todo.stepCount', count);
  return (
    <span
      title={label}
      className={cn('inline-flex shrink-0 items-center gap-0.5 tabular-nums', className)}
    >
      <ListTree size={size} aria-hidden />
      <span aria-hidden>
        {count.done}/{count.total}
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
