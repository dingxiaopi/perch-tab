import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, m as motion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { t } from '@/i18n';
import { cn } from '@/lib/utils';
import { useUI, type MenuEntry } from '@/store/ui';
import { SIZE_LABEL } from '@/widgets/registry';

export function ContextMenuHost() {
  const menu = useUI((s) => s.menu);
  return (
    <AnimatePresence>{menu && <Menu key={`${menu.x},${menu.y}`} {...menu} />}</AnimatePresence>
  );
}

function Menu({ x, y, entries: root }: { x: number; y: number; entries: MenuEntry[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y, origin: 'top left' });
  const [path, setPath] = useState<number[]>([]);
  const close = useUI((s) => s.closeMenu);
  const entries = path.reduce((items, index) => {
    const parent = items[index];
    return parent?.type === 'submenu' ? parent.entries : items;
  }, root);
  const focusAfterChange = useRef<string>('');
  const back = () => {
    focusAfterChange.current = '[data-entry="' + path.at(-1) + '"]';
    setPath(path.slice(0, -1));
  };
  const enter = (i: number) => {
    focusAfterChange.current = '[data-entry]:not(:disabled)';
    setPath([...path, i]);
  };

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
    if (focusAfterChange.current) {
      el.querySelector<HTMLButtonElement>(focusAfterChange.current)?.focus();
      focusAfterChange.current = '';
    } else el.focus({ preventScroll: true });
  }, [x, y, entries]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (useUI.getState().menu?.entries !== root) return;
      const buttons = Array.from(
        ref.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [],
      );
      const current = buttons.findIndex((el) => el === document.activeElement);
      let next: number;
      switch (e.key) {
        case 'Escape':
        case 'ArrowLeft':
          if (!path.length && e.key === 'ArrowLeft') return;
          e.preventDefault();
          e.stopPropagation();
          if (path.length) back();
          else close();
          return;
        case 'ArrowRight': {
          const index = Number(buttons[current]?.dataset.entry);
          if (entries[index]?.type === 'submenu') {
            e.preventDefault();
            enter(index);
          }
          return;
        }
        case 'Home':
          next = 0;
          break;
        case 'End':
          next = buttons.length - 1;
          break;
        case 'Tab':
        case 'ArrowUp':
        case 'ArrowDown': {
          const up = e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey);
          next = up
            ? current <= 0
              ? buttons.length - 1
              : current - 1
            : (current + 1) % buttons.length;
          break;
        }
        default:
          return;
      }
      e.preventDefault();
      e.stopPropagation();
      buttons[next]?.focus();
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
  });

  return (
    <motion.div
      ref={ref}
      role="menu"
      tabIndex={-1}
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.1 } }}
      transition={{ type: 'spring', stiffness: 700, damping: 40 }}
      style={{ left: pos.left, top: pos.top, transformOrigin: pos.origin }}
      className="panel fixed z-[70] min-w-[200px] max-w-[min(260px,calc(100vw-16px))] max-h-[calc(100dvh-16px)] overflow-y-auto overscroll-contain scroll-thin outline-none rounded-[14px] p-1.5 text-[13.5px]"
      onContextMenu={(e) => e.preventDefault()}
    >
      {path.length > 0 && (
        <>
          <button
            role="menuitem"
            className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-muted hover:bg-hover focus-visible:bg-hover"
            onClick={back}
          >
            <ChevronLeft size={16} />
            {t('common.back')}
          </button>
          <div className="mx-2 my-1 h-px bg-line" />
        </>
      )}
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
                    aria-pressed={o === entry.value}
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
            data-entry={i}
            aria-haspopup={entry.type === 'submenu' ? 'menu' : undefined}
            disabled={entry.type !== 'submenu' && entry.disabled}
            onClick={() => {
              if (entry.type === 'submenu') return enter(i);
              close();
              entry.onSelect();
            }}
            className={cn(
              'group/menu flex h-8 w-full items-center gap-2.5 rounded-[9px] px-2.5 text-left transition-colors disabled:opacity-40 focus-visible:outline-none',
              entry.type !== 'submenu' && entry.danger
                ? 'text-[#ff453a] hover:bg-[#ff453a]/10 focus-visible:bg-[#ff453a]/10'
                : 'text-fg hover:bg-accent hover:text-white focus-visible:bg-accent focus-visible:text-white',
            )}
          >
            <span className="flex w-4 justify-center opacity-80">{entry.icon}</span>
            <span className="flex-1 truncate">{entry.label}</span>
            {entry.type === 'submenu' ? (
              <ChevronRight size={14} />
            ) : (
              entry.hint && <span className="text-[11.5px] opacity-70">{entry.hint}</span>
            )}
          </button>
        );
      })}
    </motion.div>
  );
}
