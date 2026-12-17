import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';

import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/** Expandable card with animated height — used for Fall of Wickets / Ball by Ball. */
export function CollapsibleCard({
  title,
  summary,
  defaultOpen = false,
  children,
  className,
}: {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}): React.ReactElement {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();

  return (
    <Card className={cn('gap-0 overflow-hidden py-0', className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center gap-3 px-6 py-4 text-left outline-none transition-colors hover:bg-ice focus-visible:shadow-[var(--glow-focus)]"
      >
        <span className="min-w-0 flex-1 text-[15px] font-semibold text-navy">{title}</span>
        {summary ? (
          <span className="shrink-0 text-sm text-navy-secondary tabular-nums">{summary}</span>
        ) : null}
        <ChevronDown
          aria-hidden
          className={cn(
            'size-5 shrink-0 text-navy transition-transform duration-200 ease-in-out',
            open && 'rotate-180',
          )}
        />
      </button>
      <div
        id={panelId}
        role="region"
        className={cn(
          'grid transition-[grid-template-rows] duration-200 ease-in-out',
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="border-t border-border px-6 py-4">{children}</div>
        </div>
      </div>
    </Card>
  );
}
