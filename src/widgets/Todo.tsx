import { StepCount } from '@/components/ui/StepCount';
import { dueLabel, RepeatIcon } from '@/components/ui/TodoDue';
import { addQuickTodo, deleteTodos, sortedTodos } from '@/store/widgetActions';
import { useNow } from '@/lib/hooks';
import { ymd } from '@/lib/date';
import { useRef, useState } from 'react';
import { AnimatePresence, m as motion } from 'motion/react';
import { Star, Check, Plus, ArrowUp, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useData, type Todo as TodoItem } from '@/store/data';
import type { WidgetProps } from './registry';
import { WidgetShell } from './shell';
import { useDoneTodos } from './useDoneTodos';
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
        doneAt: undefined,
        steps: undefined,
      }))
    : actual;
  // 竖长卡片放不下并排的日期，换到文字下面
  const stacked = cols === 2 && rows >= 4;
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const left = todos.filter((item) => !item.done).length;
  // 未完成在前，已完成沉底
  const { done, hidden } = useDoneTodos(todos, 20);
  const sorted = sortedTodos([...todos.filter((item) => !item.done), ...done]);

  const add = () => {
    const v = text.trim();
    if (!v) return;
    addQuickTodo(v);
    setText('');
    input.current?.focus();
    list.current?.scrollTo({ top: 0 });
  };

  return (
    <WidgetShell className="paper-card todo-card flex flex-col">
      <div className="flex items-center gap-1.5 px-3.5 pb-1.5 pt-2.5">
        <span className="shrink-0 whitespace-nowrap text-[15px] font-bold">{t('todo.title')}</span>
        <span className="shrink-0 min-w-[18px] rounded-full bg-[#0c937b] px-1 text-center text-[11px] font-semibold leading-[18px] text-white tabular-nums">
          {left}
        </span>
        {todos.length > 0 && (
          <span
            className="ml-auto flex items-center gap-1.5 text-[11px] text-[var(--w-muted)] tabular-nums"
            title={t('todo.progress', { done: todos.length - left, total: todos.length })}
          >
            {cols > 2 && t('todo.progress', { done: todos.length - left, total: todos.length })}
            <svg
              className="size-[18px] -rotate-90"
              viewBox="0 0 20 20"
              fill="none"
              strokeWidth="2.6"
            >
              <circle cx="10" cy="10" r="8" stroke="var(--w-line)" />
              <circle
                cx="10"
                cy="10"
                r="8"
                pathLength={100}
                stroke="#0fa489"
                strokeLinecap="round"
                strokeDasharray="100"
                strokeDashoffset={(100 * left) / todos.length}
                className="motion-safe:transition-[stroke-dashoffset]"
              />
            </svg>
          </span>
        )}
      </div>
      <ul
        ref={list}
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
                'group/row flex items-start rounded-lg py-[3px] hover:bg-[var(--w-soft)]',
                cols === 2 ? 'gap-1 pl-1.5 pr-0.5' : 'gap-2 px-2',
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
              <div className="ml-0.5 min-w-0 flex-1">
                <span
                  title={item.text}
                  className={cn(
                    'block break-words text-[12.5px] leading-[18px] transition-colors',
                    rows === 2 && cols === 2 && 'truncate',
                    item.done && 'text-[var(--w-faint)] line-through',
                  )}
                >
                  {item.text}
                </span>
                {stacked && (
                  <span className="flex flex-wrap items-center gap-x-1.5">
                    <Due item={item} today={today} />
                    <StepCount todo={item} className="text-[10px] text-[var(--w-muted)]" />
                  </span>
                )}
              </div>
              {/* 小卡片放不下两个标签，有日期时先显示日期 */}
              {!stacked && !(cols === 2 && item.due) && (
                <StepCount
                  todo={item}
                  className={cn(
                    'text-[10px] leading-[18px] text-[var(--w-muted)]',
                    cols === 2 && 'group-hover/row:hidden group-focus-within/row:hidden',
                  )}
                />
              )}
              {!stacked && (
                <Due
                  item={item}
                  today={today}
                  compact={cols === 2}
                  className={cn(
                    cols === 2 && 'group-hover/row:hidden group-focus-within/row:hidden',
                  )}
                />
              )}
              {!item.done && (
                <button
                  data-no-drag
                  onClick={() => useData.getState().starTodo(item.id)}
                  aria-label={t(item.important ? 'todo.unstar' : 'todo.star')}
                  title={t(item.important ? 'todo.unstar' : 'todo.star')}
                  aria-pressed={!!item.important}
                  className={cn(
                    'flex size-[18px] shrink-0 items-center justify-center rounded text-[var(--w-faint)] hover:text-amber-500 focus-visible:flex',
                    item.important
                      ? 'text-amber-400'
                      : item.due && cols === 2
                        ? 'hidden group-hover/row:flex group-focus-within/row:flex'
                        : 'hidden group-hover/row:flex group-focus-within/row:flex [@media(hover:none)]:flex',
                  )}
                >
                  <Star size={13} fill={item.important ? 'currentColor' : 'none'} />
                </button>
              )}
              <button
                data-no-drag
                onClick={() => deleteTodos(item.id)}
                title={t('common.delete')}
                aria-label={t('common.delete')}
                className="-ml-0.5 hidden size-[18px] shrink-0 items-center justify-center rounded text-[var(--w-faint)] hover:text-red-500 group-hover/row:flex group-focus-within/row:flex"
              >
                <X size={12} />
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
        {hidden > 0 && (
          <li className="px-2 py-1 text-[11px] text-[var(--w-muted)]">
            {t('todo.moreDone', { n: hidden })}
          </li>
        )}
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
            onClick={() => (text.trim() ? add() : input.current?.focus())}
            className="shrink-0 rounded-full hover:bg-[var(--w-field)] disabled:text-[var(--w-faint)]"
          >
            {text.trim() ? (
              <ArrowUp className="rounded-full bg-[#0c937b] p-0.5 text-white" size={17} />
            ) : (
              <Plus size={15} strokeWidth={2.5} />
            )}
          </button>
          <input
            ref={input}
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

function Due({
  item,
  today,
  compact,
  className,
}: {
  item: Pick<TodoItem, 'done' | 'due' | 'time' | 'repeat'>;
  today: string;
  compact?: boolean;
  className?: string;
}) {
  if (!item.due || item.done) return null;
  const late = item.due < today;
  return (
    <span
      className={cn(
        'inline-block shrink-0 rounded px-1 text-[10px] leading-[18px]',
        late ? 'bg-red-500/85 text-white' : 'bg-[var(--w-field)]',
        className,
      )}
      title={[item.due, item.time].filter(Boolean).join(' ')}
    >
      <RepeatIcon todo={item} size={9} />{' '}
      {late ? t('todo.overdue') : dueLabel(item, today, compact)}
    </span>
  );
}
