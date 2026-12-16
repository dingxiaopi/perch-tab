import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, m as motion } from 'motion/react';
import { cn } from '@/lib/utils';
import { useUI, type MenuEntry } from '@/store/ui';
import { SIZE_LABEL } from '@/widgets/registry';

export function ContextMenuHost() {
  const menu = useUI((s) => s.menu);
  return (
    <AnimatePresence>{menu && <Menu key={`${menu.x},${menu.y}`} {...menu} />}</AnimatePresence>
  );
}

function Menu({ x, y, entries }: { x: number; y: number; entries: MenuEntry[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y, origin: 'top left' });
  const [active, setActive] = useState(-1);
  const close = useUI((s) => s.closeMenu);
  const actionable = entries
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => (e.type === undefined || e.type === 'item') && !e.disabled)
    .map(({ i }) => i);

  // 贴边翻转，保证菜单不出屏
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { offsetWidth: w, offsetHeight: h } = el;
    const flipX = x + w > window.innerWidth - 8;
    const flipY = y + h > window.innerHeight - 8;
    setPos({
      left: flipX ? Math.max(8, x - w) : x,
      top: flipY ? Math.max(8, y - h) : y,
      origin: `${flipY ? 'bottom' : 'top'} ${flipX ? 'right' : 'left'}`,
    });
  }, [x, y]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setActive((a) => {
          const idx = actionable.indexOf(a);
          const next = e.key === 'ArrowDown' ? idx + 1 : idx - 1;
          return actionable[(next + actionable.length) % actionable.length] ?? -1;
        });
      } else if (e.key === 'Enter' && active >= 0) {
        e.preventDefault();
        const entry = entries[active];
        if (entry && (entry.type === undefined || entry.type === 'item')) {
          close();
          entry.onSelect();
        }
      }
    };
    const onBlur = () => close();
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('blur', onBlur);
    window.addEventListener('resize', onBlur);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onBlur);
    };
  }, [close, actionable, active, entries]);

  return (
    <motion.div
      ref={ref}
      role="menu"
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.1 } }}
      transition={{ type: 'spring', stiffness: 700, damping: 40 }}
      style={{ left: pos.left, top: pos.top, transformOrigin: pos.origin }}
      className="panel fixed z-[70] min-w-[200px] max-w-[260px] rounded-[14px] p-1.5 text-[13.5px]"
      onContextMenu={(e) => e.preventDefault()}
    >
      {entries.map((entry, i) => {
        if (entry.type === 'separator') {
          // 去掉首尾和连续分隔线
          const prev = entries[i - 1];
          if (!prev || prev.type === 'separator' || i === entries.length - 1) return null;
          return <div key={i} className="mx-2 my-1 h-px bg-line" />;
        }
        if (entry.type === 'label') {
          return (
            <div key={i} className="px-2.5 pb-1 pt-1.5 text-[11.5px] font-medium text-faint">
              {entry.label}
            </div>
          );
        }
        if (entry.type === 'sizes') {
          return (
            <div key={i} className="flex items-center gap-2 px-2.5 py-1.5">
              <span className="text-muted">{entry.label}</span>
              <div className="ml-auto flex gap-1">
                {entry.options.map((o) => (
                  <button
                    key={o}
                    onClick={() => {
                      entry.onSelect(o);
                      close();
                    }}
                    className={cn(
                      'h-6 rounded-md px-1.5 text-[11.5px] tabular-nums transition-colors',
                      o === entry.value
                        ? 'bg-accent text-white'
                        : 'bg-field text-fg hover:bg-hover',
                    )}
                  >
                    {SIZE_LABEL[o]}
                  </button>
                ))}
              </div>
            </div>
          );
        }
        return (
          <button
            key={i}
            role="menuitem"
            disabled={entry.disabled}
            onMouseEnter={() => setActive(i)}
            onMouseLeave={() => setActive(-1)}
            onClick={() => {
              close();
              entry.onSelect();
            }}
            className={cn(
              'flex h-8 w-full items-center gap-2.5 rounded-[9px] px-2.5 text-left transition-colors disabled:opacity-40',
              entry.danger ? 'text-[#ff453a]' : 'text-fg',
              active === i && (entry.danger ? 'bg-[#ff453a]/10' : 'bg-accent text-white'),
            )}
          >
            <span
              className={cn(
                'flex w-4 justify-center',
                active === i && !entry.danger ? 'text-white' : 'opacity-70',
              )}
            >
              {entry.icon}
            </span>
            <span className="flex-1 truncate">{entry.label}</span>
            {entry.hint && (
              <span
                className={cn(
                  'text-[11.5px]',
                  active === i && !entry.danger ? 'text-white/70' : 'text-faint',
                )}
              >
                {entry.hint}
              </span>
            )}
          </button>
        );
      })}
    </motion.div>
  );
}
