import { cn } from '@/lib/utils';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

/** Mobile Paid/Unpaid style — active = orange gradient pill + glow. */
export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
}): React.ReactElement {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex rounded-[15px] border border-border bg-white p-1 shadow-[0_4px_8px_rgba(1,64,109,0.06)]"
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              'rounded-full px-4 py-1.5 text-[15px] font-semibold whitespace-nowrap outline-none transition-[color,background,box-shadow] focus-visible:shadow-[var(--glow-focus)]',
              selected ? 'seg-active' : 'text-navy hover:bg-navy-tint/50',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
