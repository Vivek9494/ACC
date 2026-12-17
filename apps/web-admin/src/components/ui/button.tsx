import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[15px] text-[15px] font-semibold leading-5 outline-none transition-[color,background-color,box-shadow,transform,filter] focus-visible:shadow-[var(--glow-focus)] disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        /** Orange gradient CTA (mobile primary). */
        default: 'btn-grad btn-grad-primary',
        primary: 'btn-grad btn-grad-primary',
        /** Teal gradient CTA. */
        secondary: 'btn-grad btn-grad-secondary',
        /** White + border (mobile tertiary). `outline` kept as alias for call sites. */
        tertiary: 'btn-tertiary',
        outline: 'btn-tertiary',
        navy: 'btn-grad btn-grad-navy',
        destructive: 'btn-grad btn-grad-destructive',
        ghost: 'text-navy hover:bg-navy-tint/60',
        /** Small labels/links — use orangeText for contrast under 18px. */
        link: 'h-auto rounded-none px-0 text-[15px] font-semibold text-orange-text underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-11 min-h-11 px-5',
        sm: 'h-11 min-h-11 px-4',
        lg: 'h-11 min-h-11 px-6',
        icon: 'size-11',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }): React.ReactElement {
  const Comp = asChild ? Slot : 'button';
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };
