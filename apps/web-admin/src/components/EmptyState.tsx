import { cn } from '@/lib/utils';

import { Button } from '@/components/ui/button';

export const EMPTY_ILLUSTRATIONS = {
  matches: '/illustrations/empty-matches.png',
  leaderboard: '/illustrations/empty-leaderboard.png',
  birthdays: '/illustrations/empty-birthdays.png',
  players: '/illustrations/batsman.png',
  playersSmall: '/illustrations/batsman-small.png',
  cancelled: '/illustrations/cancelled-match.png',
} as const;

export type EmptyIllustration = keyof typeof EMPTY_ILLUSTRATIONS;

export function EmptyState({
  title,
  description,
  illustration = 'players',
  size = 'default',
  actionLabel,
  onAction,
  className,
}: {
  title: string;
  description?: string;
  illustration?: EmptyIllustration;
  size?: 'default' | 'compact';
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}): React.ReactElement {
  const px = size === 'compact' ? 80 : 120;
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 px-4 py-10 text-center', className)}>
      <img
        src={EMPTY_ILLUSTRATIONS[illustration]}
        alt=""
        width={px}
        height={px}
        className="object-contain"
      />
      <p className="text-base font-semibold text-navy">{title}</p>
      {description ? <p className="max-w-sm text-sm text-navy-secondary">{description}</p> : null}
      {actionLabel && onAction ? (
        <Button type="button" className="mt-2" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
