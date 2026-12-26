import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { clamp, round } from '../lib/utils';

function commitNumber(raw: string, value: number, min?: number, max?: number, step?: number): number | null {
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  let v = n;
  if (min !== undefined) v = Math.max(min, v);
  if (max !== undefined) v = Math.min(max, v);
  if (step && step > 0) v = Math.round(v / step) * step;
  return round(v, 4);
}

export function NumField({
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  disabled,
  className = '',
  title,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  className?: string;
  title?: string;
}) {
  const [text, setText] = useState(String(round(value, 4)));
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setText(String(round(value, 4)));
  }, [value]);

  const commit = () => {
    const next = commitNumber(text, value, min, max, step);
    if (next === null) {
      setText(String(round(value, 4)));
    } else {
      setText(String(next));
      if (next !== value) onChange(next);
    }
  };

  return (
    <div className={`relative ${className}`} title={title}>
      <input
        type="number"
        className={`input timecode pr-8 ${unit ? 'pr-8' : ''}`}
        value={text}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onFocus={() => {
          focused.current = true;
        }}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          focused.current = false;
          commit();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commit();
            (e.target as HTMLInputElement).blur();
          } else if (e.key === 'Escape') {
            setText(String(round(value, 4)));
            (e.target as HTMLInputElement).blur();
          }
          e.stopPropagation();
        }}
      />
      {unit && <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-faint">{unit}</span>}
    </div>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  onStart,
  onEnd,
  unit,
  disabled,
  format,
  compact,
}: {
  label?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  onStart?: () => void;
  onEnd?: () => void;
  unit?: string;
  disabled?: boolean;
  format?: (v: number) => string;
  compact?: boolean;
}) {
  const pct = clamp(((value - min) / (max - min)) * 100, 0, 100);
  const display = format ? format(value) : `${round(value, 2)}${unit || ''}`;
  return (
    <div className={compact ? '' : 'mb-2'}>
      {label && (
        <div className="mb-0.5 flex items-center justify-between gap-2">
          <span className="text-[11px] text-muted">{label}</span>
          <span className="timecode text-[10.5px] text-faint">{display}</span>
        </div>
      )}
      <input
        type="range"
        className={`rng ${min < 0 ? 'center' : ''}`}
        min={min}
        max={max}
        step={step}
        value={Number.isFinite(value) ? clamp(value, min, max) : 0}
        disabled={disabled}
        style={{ ['--pct' as string]: `${pct}%` }}
        onPointerDown={() => onStart?.()}
        onPointerUp={() => onEnd?.()}
        onPointerCancel={() => onEnd?.()}
        onBlur={() => onEnd?.()}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function Section({
  title,
  icon,
  children,
  defaultOpen = true,
  right,
}: {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  right?: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-line last:border-b-0">
      <div className="flex items-center justify-between px-3 py-2">
        <button type="button" className="flex flex-1 items-center gap-1.5 text-left" onClick={() => setOpen((v) => !v)}>
          <ChevronDown size={12} className={`text-faint transition-transform ${open ? '' : '-rotate-90'}`} />
          {icon && <span className="text-muted">{icon}</span>}
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">{title}</span>
        </button>
        {right}
      </div>
      {open && <div className="px-3 pb-3 pt-0.5">{children}</div>}
    </section>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  const control = (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-[18px] w-[32px] shrink-0 rounded-full border transition-colors disabled:opacity-40 ${
        checked ? 'border-accent/60 bg-accent/70' : 'border-line2 bg-bg'
      }`}
    >
      <span
        className={`absolute top-[2px] h-[12px] w-[12px] rounded-full bg-white shadow transition-all ${
          checked ? 'left-[16px]' : 'left-[2px]'
        }`}
      />
    </button>
  );
  if (!label) return control;
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <span className="text-[11.5px] text-ink">{label}</span>
      {control}
    </div>
  );
}

export function ColorField({
  value,
  onChange,
  label,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5">
      {label && <span className="min-w-0 flex-1 truncate text-[11px] text-muted">{label}</span>}
      <input
        type="color"
        value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#000000'}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
        className="h-7 w-8 cursor-pointer rounded-md border border-line bg-transparent p-0.5 disabled:opacity-40"
      />
      <input
        type="text"
        value={value}
        disabled={disabled}
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
        className="input timecode w-[78px] px-1.5 text-[10.5px] uppercase"
      />
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="mb-2 block last:mb-0">
      <span className="mb-1 block text-[10.5px] text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[10px] leading-snug text-faint">{hint}</span>}
    </label>
  );
}
