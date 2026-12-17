import type * as React from 'react';

import { cn } from '@/lib/utils';

function Input({ className, type, ...props }: React.ComponentProps<'input'>): React.ReactElement {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'flex h-11 w-full min-w-0 rounded-[15px] border border-border bg-white px-4 text-[15px] text-navy shadow-none outline-none transition-[color,box-shadow,border-color]',
        'placeholder:text-placeholder',
        'focus-visible:border-teal focus-visible:shadow-[var(--glow-focus)]',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'aria-invalid:border-error',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
