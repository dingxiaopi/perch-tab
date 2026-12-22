import {
  forwardRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { m as motion } from 'motion/react';
import { cn } from '@/lib/utils';
import { t } from '@/i18n';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: 'sm' | 'md' }
>(function Button({ variant = 'secondary', size = 'md', className, ...rest }, ref) {
  return (
    <button
      ref={ref}
      className={cn(
        'inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] font-medium transition-[background,transform,opacity,box-shadow] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45',
        size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-9 px-4 text-[13.5px]',
        variant === 'primary' &&
          'bg-accent text-white shadow-[0_1px_2px_rgb(0_0_0/0.15),inset_0_0.5px_0_rgb(255_255_255/0.25)] hover:brightness-110',
        variant === 'secondary' && 'bg-field text-fg hover:bg-hover',
        variant === 'ghost' && 'text-fg hover:bg-hover',
        variant === 'danger' && 'bg-[#ff453a]/10 text-[#ff453a] hover:bg-[#ff453a]/16',
        className,
      )}
      {...rest}
    />
  );
});

export function IconButton({
  className,
  label,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-8 items-center justify-center rounded-[9px] text-muted transition-colors hover:bg-hover hover:text-fg active:scale-95',
        className,
      )}
      {...rest}
    />
  );
}

export function Switch({
  disabled,
  checked,
  onChange,
  label,
}: {
  disabled?: boolean;
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
}) {
  return (
    <button
      role="switch"
      disabled={disabled}
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex disabled:opacity-50 disabled:cursor-not-allowed h-[22px] w-[38px] shrink-0 items-center rounded-full p-[2px] transition-colors duration-200',
        checked ? 'bg-[#34c759]' : 'bg-[rgb(120_120_128/0.32)]',
      )}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 700, damping: 35 }}
        className={cn(
          'block size-[18px] rounded-full bg-white shadow-[0_2px_4px_rgb(0_0_0/0.2),0_0_0_0.5px_rgb(0_0_0/0.04)]',
          checked && 'ml-auto',
        )}
      />
    </button>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
}: {
  label?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="flex w-full min-w-0 items-center gap-3">
      <input
        type="range"
        aria-label={label}
        className="range min-w-0 flex-1"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ ['--pct' as string]: `${pct}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="w-12 text-right text-[12px] tabular-nums text-muted">
        {format ? format(value) : value}
      </span>
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T;
  options: Array<{ value: T; label: ReactNode; disabled?: boolean }>;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div
      className={cn('segmented relative inline-flex rounded-[10px] bg-field p-[3px]', className)}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            aria-pressed={active}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative z-0 flex h-7 flex-1 items-center justify-center gap-1 whitespace-nowrap disabled:opacity-45 rounded-[8px] px-3 text-[12.5px] font-medium transition-colors',
              active ? 'text-fg' : 'text-muted hover:text-fg',
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${options.map((x) => x.value).join('-')}`}
                transition={{ type: 'spring', stiffness: 600, damping: 40 }}
                className="absolute inset-0 -z-10 rounded-[8px] bg-white shadow-[0_1px_3px_rgb(0_0_0/0.12),0_0_0_0.5px_rgb(0_0_0/0.04)] dark:bg-white/16"
              />
            )}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export const TextInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { leading?: ReactNode }
>(function TextInput({ className, leading, ...rest }, ref) {
  return (
    <label
      className={cn(
        'flex h-10 min-w-0 items-center gap-2 rounded-[11px] bg-field px-3 text-[14px] text-fg ring-accent/40 transition-shadow focus-within:ring-2',
        className,
      )}
    >
      {leading && <span className="text-muted">{leading}</span>}
      <input
        ref={ref}
        className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-faint"
        {...rest}
      />
    </label>
  );
});

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] bg-soft px-1 font-sans text-[11px] text-muted shadow-[inset_0_-1px_0_var(--panel-line)]">
      {children}
    </kbd>
  );
}

export function ColorDots({
  value,
  colors,
  onChange,
  custom = true,
}: {
  value?: string;
  colors: string[];
  onChange: (c: string) => void;
  custom?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {colors.map((c) => (
        <button
          key={c}
          aria-label={c}
          onClick={() => onChange(c)}
          className={cn(
            'size-6 rounded-full shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.15)] transition-transform hover:scale-110',
            value?.toLowerCase() === c.toLowerCase() &&
              'ring-2 ring-accent ring-offset-2 ring-offset-[var(--panel-solid)]',
          )}
          style={{ background: c }}
        />
      ))}
      {custom && (
        <label
          className="relative size-6 cursor-pointer overflow-hidden rounded-full shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.15)]"
          style={{ background: 'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)' }}
          title={t('set.customColor')}
        >
          <input
            type="color"
            className="swatch-input absolute inset-0 opacity-0"
            value={value?.startsWith('#') && value.length === 7 ? value : '#4f7cff'}
            onChange={(e) => onChange(e.target.value)}
          />
        </label>
      )}
    </div>
  );
}
