import { useState } from 'react';
import { AnimatePresence, m as motion } from 'motion/react';
import { Check, Plus, X, ListChecks } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useData } from '@/store/data';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';
import { t } from '@/i18n';

export default function Todo({ rows, cols, preview }: WidgetProps) {
  const actual = useData((s) => s.todos);
  const todos = preview
    ? [t('add.demoTodo1'), t('add.demoTodo2'), t('add.demoTodo3')].map((text, i) => ({
        text,
        id: String(i),
        done: i === 2,
      }))
    : actual;
  const [text, setText] = useState('');
  const left = todos.filter((item) => !item.done).length;
  // 未完成在前，已完成沉底
  const sorted = [...todos.filter((item) => !item.done), ...todos.filter((item) => item.done)];

  const add = () => {
    const v = text.trim();
    if (!v) return;
    useData.getState().addTodo(v);
    setText('');
  };

  return (
    <WidgetShell className="flex flex-col">
      <div className="flex items-center gap-1.5 px-3.5 pb-1.5 pt-3">
        <span className="shrink-0 whitespace-nowrap text-[14px] font-semibold">
          {t('todo.title')}
        </span>
        <span className="shrink-0 rounded-full bg-[#16946d] px-1.5 text-[11px] font-semibold leading-[17px] text-white tabular-nums">
          {left}
        </span>
        {todos.some((item) => item.done) && (
          <button
            title={t('todo.clearDone')}
            aria-label={t('todo.clearDone')}
            data-no-drag
            onClick={() => useData.getState().clearDoneTodos()}
            className="ml-auto min-w-0 truncate whitespace-nowrap text-[11px] text-[var(--w-faint)] transition-colors hover:text-[var(--w-fg)]"
          >
            {cols === 2 ? <ListChecks size={16} /> : t('todo.clearDone')}
          </button>
        )}
      </div>
      <ul data-scroll className="scroll-none min-h-0 flex-1 overflow-y-auto px-2">
        <AnimatePresence initial={false}>
          {sorted.map((item) => (
            <motion.li
              key={item.id}
              layout
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 40 }}
              className="group flex items-start gap-2 rounded-lg px-2 py-[3px] hover:bg-[var(--w-soft)]"
            >
              <button
                data-no-drag
                onClick={() => useData.getState().toggleTodo(item.id)}
                aria-label={t(item.done ? 'todo.markUndone' : 'todo.markDone')}
                className={cn(
                  'mt-[1px] flex size-[16px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-all',
                  item.done
                    ? 'border-[#34c759] bg-[#34c759] text-white'
                    : 'border-[var(--w-faint)] hover:border-[#34c759]',
                )}
              >
                {item.done && <Check size={10} strokeWidth={3.5} />}
              </button>
              <span
                title={item.text}
                className={cn(
                  'min-w-0 flex-1 break-words text-[12.5px] leading-[18px] transition-colors',
                  rows === 2 && cols === 2 && 'truncate',
                  item.done && 'text-[var(--w-faint)] line-through',
                )}
              >
                {item.text}
              </span>
              <button
                data-no-drag
                onClick={() => useData.getState().removeTodo(item.id)}
                aria-label={t('common.delete')}
                className="hidden size-[18px] shrink-0 items-center justify-center rounded text-[var(--w-faint)] hover:text-[var(--w-fg)] group-hover:flex"
              >
                <X size={12} />
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
        {!todos.length && (
          <li className="px-2 pt-3 text-center text-[12px] text-[var(--w-faint)]">
            {t('todo.empty')}
          </li>
        )}
      </ul>
      <div className="p-2 pt-0.5">
        <label className="flex h-[29px] items-center gap-1.5 rounded-[10px] bg-[var(--w-field)] px-2.5 focus-within:ring-1 focus-within:ring-[var(--w-line)]">
          <Plus size={14} className="shrink-0 text-[var(--w-faint)]" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) add();
            }}
            aria-label={t('todo.placeholder')}
            placeholder={t(cols === 2 ? 'todo.short' : 'todo.placeholder')}
            className="min-w-0 flex-1 bg-transparent text-[12.5px] outline-none placeholder:text-[var(--w-faint)]"
          />
        </label>
      </div>
    </WidgetShell>
  );
}
