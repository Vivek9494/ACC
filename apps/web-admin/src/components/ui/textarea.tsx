import type * as React from 'react';

import { cn } from '@/lib/utils';

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>): React.ReactElement {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'flex min-h-24 w-full min-w-0 rounded-[15px] border border-border bg-white px-4 py-3 text-[15px] text-navy shadow-none outline-none transition-[color,box-shadow,border-color]',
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

export { Textarea };
