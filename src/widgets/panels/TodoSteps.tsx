/** 待办详情里的子任务：勾选、改名、删除，可一次粘贴整张清单。 */
import { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { GrowingText } from '@/components/ui/GrowingText';
import { t } from '@/i18n';
import { splitSteps, type TodoStep } from '@/lib/todoSteps';
import { cn, uid } from '@/lib/utils';
import { useData, type Todo } from '@/store/data';
import { deleteStep } from '@/store/widgetActions';

export function TodoSteps({ todo }: { todo: Todo }) {
  const [draft, setDraft] = useState('');
  const update = (fn: (steps: TodoStep[]) => TodoStep[]) =>
    useData.getState().updateSteps(todo.id, fn);
  const patch = (id: string, p: Partial<TodoStep>) =>
    update((steps) => steps.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const add = (texts: string[]) => {
    if (!texts.length) return;
    update((steps) => [...steps, ...texts.map((text) => ({ id: uid('k'), text, done: false }))]);
    setDraft('');
  };
  return (
    <div className="pb-1.5 pl-[34px] pr-2">
      {todo.steps && (
        <ul aria-label={t('todo.steps')}>
          {todo.steps.map((step) => (
            <li key={step.id} className="group/step flex items-start gap-2 py-1">
              <button
                onClick={() => patch(step.id, { done: !step.done })}
                aria-label={t('todo.stepCheck', { name: step.text })}
                aria-pressed={step.done}
                className={cn(
                  'mt-0.5 grid size-4 shrink-0 place-items-center rounded-[5px] border-[1.5px] transition-colors',
                  step.done
                    ? 'border-[#34c759] bg-[#34c759] text-white'
                    : 'border-faint hover:border-accent',
                )}
              >
                {step.done && <Check size={10} strokeWidth={3.5} aria-hidden />}
              </button>
              <GrowingText
                value={step.text}
                label={t('todo.stepText')}
                onSave={(text) => patch(step.id, { text })}
                className={cn('text-[13px]', step.done && 'text-faint line-through')}
              />
              <button
                onClick={() => deleteStep(todo.id, step.id)}
                aria-label={t('todo.stepDelete', { name: step.text })}
                className="grid size-5 shrink-0 place-items-center rounded text-faint hover:text-[#ff453a] focus:opacity-100 group-hover/step:opacity-100 [@media(hover:hover)]:opacity-0"
              >
                <X size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="flex items-center gap-2 py-1 text-[13px]">
        <Plus size={16} className="shrink-0 text-faint" aria-hidden />
        <input
          value={draft}
          autoFocus={!todo.steps}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) add(splitSteps(draft));
          }}
          onPaste={(e) => {
            const text = e.clipboardData.getData('text');
            const lines = splitSteps(text);
            // 单行照常粘贴，方便接着改
            if (lines.length < 2) return;
            e.preventDefault();
            add(draft.trim() ? [draft.trim(), ...lines] : lines);
          }}
          onBlur={() => add(splitSteps(draft))}
          aria-label={t('todo.stepAdd')}
          placeholder={t('todo.stepAdd')}
          className="h-6 min-w-0 flex-1 bg-transparent outline-none placeholder:text-faint"
        />
      </label>
    </div>
  );
}
