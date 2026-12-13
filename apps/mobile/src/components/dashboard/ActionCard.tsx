import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Button } from '../ui/Button';
import { MomCardSurface } from '../ui/MomCardSurface';
import { Text } from '../ui/Text';
import {
  HIGHLIGHT_CARD_SHELL_STYLE,
  HIGHLIGHT_CARD_TITLE_CLASS,
} from '../../theme/surfaces';

export type ActionCardUrgency = 'normal' | 'urgent';

export interface ActionCardProps {
  title: string;
  actionLabel: string;
  onAction: () => void;
  actionDisabled?: boolean;
  children?: ReactNode;
  /** Small uppercase line above the title (tournament, time). */
  eyebrow?: string;
  urgency?: ActionCardUrgency;
  /**
   * Optional surface override (e.g. Home MoM). When set, replaces the
   * default urgency border/background classes only.
   */
  className?: string;
  /** Optional title colour override when using a custom surface. */
  titleClassName?: string;
  /**
   * Optional diagonal teal MoM surface ({@link MomCardSurface}).
   * Pass {@link momCardGradient} (or any two stops — currently Home always
   * uses momCardGradient via MomCardSurface).
   */
  gradientColors?: readonly [string, string];
}

/** Shared "do this now" card — scorecard confirm, MoM, and similar home duties. */
export function ActionCard({
  title,
  actionLabel,
  onAction,
  actionDisabled = false,
  children,
  eyebrow,
  urgency = 'normal',
  className,
  titleClassName,
  gradientColors,
}: ActionCardProps): React.ReactElement {
  const urgent = urgency === 'urgent';
  const useMomSurface = Boolean(gradientColors);
  const useHighlightSurface = !className && !useMomSurface && !urgent;

  const resolvedTitleClass =
    titleClassName ??
    (useMomSurface
      ? 'font-sans-bold text-lg text-white'
      : urgent
        ? 'font-sans-bold text-lg text-error'
        : useHighlightSurface
          ? HIGHLIGHT_CARD_TITLE_CLASS
          : 'font-sans-bold text-lg text-primary');

  const body = (
    <>
      {eyebrow ? (
        <Text
          className={`font-sans-medium text-xs uppercase tracking-wider ${
            useMomSurface ? 'text-white/80' : 'text-on-surface-variant'
          }`}
        >
          {eyebrow}
        </Text>
      ) : null}
      <Text className={resolvedTitleClass}>{title}</Text>
      {children}
      <Button
        label={actionLabel}
        onPress={onAction}
        disabled={actionDisabled}
        fullWidth
        className={useMomSurface ? '-mt-1' : undefined}
      />
    </>
  );

  if (useMomSurface) {
    return <MomCardSurface>{body}</MomCardSurface>;
  }

  if (useHighlightSurface) {
    return (
      <View className="gap-5 p-4" style={HIGHLIGHT_CARD_SHELL_STYLE}>
        {body}
      </View>
    );
  }

  const surfaceClass =
    className ??
    (urgent
      ? 'rounded-control border border-error bg-error-container'
      : 'rounded-control border border-primary bg-primary-container/40');

  return <View className={`gap-5 p-4 ${surfaceClass}`}>{body}</View>;
}
