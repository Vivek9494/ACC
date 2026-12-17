import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';

import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center justify-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-orange-tint text-orange-text',
        secondary: 'border-transparent bg-teal-tint text-teal-text',
        outline: 'border-border bg-white text-navy',
        /** Live match / in-progress. */
        live: 'border-transparent bg-orange-tint text-orange-text',
        /** Completed / success. */
        upcoming: 'border-transparent bg-navy-tint text-navy',
        completed: 'border-transparent bg-teal-tint text-teal-text',
        muted: 'border-transparent bg-navy-tint text-navy-secondary',
        /** Cancelled / error. */
        destructive: 'border-transparent bg-red-tint text-red-text',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants>): React.ReactElement {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
