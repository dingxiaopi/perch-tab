import { dueLabel, RepeatIcon } from '@/components/ui/TodoDue';
import { addQuickTodo, deleteTodos, sortedTodos } from '@/store/widgetActions';
import { useNow } from '@/lib/hooks';
import { ymd } from '@/lib/date';
import { useState } from 'react';
import { AnimatePresence, m as motion } from 'motion/react';
import { Star, Check, Plus, X, ListChecks } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useData } from '@/store/data';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';
import { t } from '@/i18n';

export default function Todo({ rows, cols, preview }: WidgetProps) {
  const today = ymd(useNow(60000));
  const actual = useData((s) => s.todos);
  const todos = preview
    ? [t('add.demoTodo1'), t('add.demoTodo2'), t('add.demoTodo3')].map((text, i) => ({
        text,
        id: String(i),
        done: i === 2,
        important: i === 0,
        createdAt: i,
        due: undefined,
        time: undefined,
        repeat: undefined,
      }))
    : actual;
  const [text, setText] = useState('');
  const left = todos.filter((item) => !item.done).length;
  // 未完成在前，已完成沉底
  const sorted = sortedTodos(todos);

  const add = () => {
    const v = text.trim();
    if (!v) return;
    addQuickTodo(v);
    setText('');
  };

  return (
    <WidgetShell className="paper-card todo-card flex flex-col">
      <div className="flex items-center gap-1.5 px-3.5 pb-1.5 pt-2.5">
        <span className="shrink-0 whitespace-nowrap text-[15px] font-bold">{t('todo.title')}</span>
        <span className="shrink-0 min-w-[18px] rounded-full bg-[#0c937b] px-1 text-center text-[11px] font-semibold leading-[18px] text-white tabular-nums">
          {left}
        </span>
        {todos.some((item) => item.done) && (
          <button
            title={t('todo.clearDone')}
            aria-label={t('todo.clearDone')}
            data-no-drag
            onClick={() => deleteTodos()}
            className="ml-auto min-w-0 truncate whitespace-nowrap text-[11px] text-[var(--w-faint)] transition-colors hover:text-[var(--w-fg)]"
          >
            {cols === 2 ? <ListChecks size={16} /> : t('todo.clearDone')}
          </button>
        )}
      </div>
      <ul
        data-scroll
        className="scroll-none min-h-0 flex-1 overflow-y-auto overscroll-contain px-2"
      >
        <AnimatePresence initial={false}>
          {sorted.map((item) => (
            <motion.li
              key={item.id}
              layout
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 40 }}
              className={cn(
                'group flex items-start rounded-lg py-[3px] hover:bg-[var(--w-soft)]',
                cols === 2 ? 'gap-1.5 px-1.5' : 'gap-2 px-2',
              )}
            >
              <button
                data-no-drag
                onClick={() => useData.getState().toggleTodo(item.id)}
                aria-label={t(item.done ? 'todo.markUndone' : 'todo.markDone')}
                className={cn(
                  'mt-[1px] flex size-[16px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-all',
                  item.done
                    ? 'border-[#0fa489] bg-[#0fa489] text-white'
                    : 'border-[var(--w-faint)] hover:border-[#0fa489]',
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
              {item.due && !item.done && (
                <span
                  className={cn(
                    'shrink-0 rounded px-1 text-[10px] leading-[18px]',
                    cols === 2 && 'group-hover:hidden',
                    item.due < today ? 'bg-red-500/85 text-white' : 'bg-[var(--w-field)]',
                  )}
                  title={[item.due, item.time].filter(Boolean).join(' ')}
                >
                  <RepeatIcon todo={item} size={9} />{' '}
                  {item.due < today ? t('todo.overdue') : dueLabel(item, today, cols === 2)}
                </span>
              )}
              {item.important && !item.done && (
                <Star size={12} className="mt-0.5 shrink-0 fill-amber-400 text-amber-400" />
              )}
              <button
                data-no-drag
                onClick={() => deleteTodos(item.id)}
                aria-label={t('common.delete')}
                className="hidden size-[18px] shrink-0 items-center justify-center rounded text-[var(--w-faint)] hover:text-[var(--w-fg)] group-hover:flex"
              >
                <X size={12} />
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
        {!todos.length && (
          <li className="grid h-full place-items-center px-2 text-center text-[12px] text-[var(--w-faint)]">
            {t('todo.empty')}
          </li>
        )}
      </ul>
      <div className="px-2.5 pb-2.5 pt-0.5">
        <div className="flex h-[29px] items-center gap-1.5 rounded-xl bg-[var(--w-field)] px-2.5 focus-within:ring-1 focus-within:ring-[var(--w-line)]">
          <button
            aria-label={t('common.add')}
            data-no-drag
            onClick={add}
            disabled={!text.trim()}
            className="shrink-0 rounded-full hover:bg-[var(--w-field)] disabled:text-[var(--w-faint)]"
          >
            <Plus size={15} strokeWidth={2.5} />
          </button>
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
        </div>
      </div>
    </WidgetShell>
  );
}
