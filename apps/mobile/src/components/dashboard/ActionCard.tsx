import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AccentGradientFill } from '../ui/AccentGradientFill';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';
import { momCardGlow, momCardGlowBoxShadow } from '../../theme/colors';
import { radius } from '../../theme/radius';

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
   * Optional diagonal gradient + soft teal glow (Home MoM only).
   * Other ActionCard callers stay on the default surface classes.
   * Uses CSS/experimental_backgroundImage (same as buttons) — not
   * expo-linear-gradient, which is missing from the current native binary.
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
  const surfaceClass =
    className ??
    (gradientColors
      ? 'border-transparent'
      : urgent
        ? 'border-error bg-error-container'
        : 'border-primary bg-primary-container/40');
  const resolvedTitleClass =
    titleClassName ?? (urgent ? 'text-error' : 'text-primary');

  const body = (
    <>
      {eyebrow ? (
        <Text className="font-sans-medium text-xs uppercase tracking-wider text-on-surface-variant">
          {eyebrow}
        </Text>
      ) : null}
      <Text className={`font-sans-bold text-lg ${resolvedTitleClass}`}>{title}</Text>
      {children}
      <Button
        label={actionLabel}
        onPress={onAction}
        disabled={actionDisabled}
        fullWidth
        className={gradientColors ? '-mt-1' : undefined}
      />
    </>
  );

  const layoutClass = `gap-5 rounded-control border p-4 ${surfaceClass}`;

  if (gradientColors) {
    // Outer View owns the glow (no overflow:hidden — iOS clips shadows otherwise).
    // Inner View clips the CSS gradient fill to the radius.
    return (
      <View
        style={[
          styles.glowOuter,
          { backgroundColor: gradientColors[0] },
          Platform.OS === 'web'
            ? { boxShadow: momCardGlowBoxShadow }
            : momCardGlow,
        ]}
      >
        <View className={layoutClass} style={styles.gradientInner}>
          <AccentGradientFill stops={gradientColors} direction="diagonal" />
          {body}
        </View>
      </View>
    );
  }

  return <View className={layoutClass}>{body}</View>;
}

const styles = StyleSheet.create({
  glowOuter: {
    borderRadius: radius,
    // ScrollView content is only px-4 (16) from the screen edge; glow needs
    // ~24px (shadowRadius 16 + offset 8). Extra margin is MoM-only (gradient path).
    marginHorizontal: 8,
    marginBottom: 16,
  },
  gradientInner: {
    borderRadius: radius,
    overflow: 'hidden',
  },
});
