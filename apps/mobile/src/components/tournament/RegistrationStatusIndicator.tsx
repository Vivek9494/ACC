import { StyleSheet, View } from 'react-native';

import type { RegistrationStatusIndicatorVariant } from '../../lib/tournament-registration-cta';
import { radius } from '../../theme/radius';
import {
  AccentGradientFill,
  SECONDARY_GLOW,
  SECONDARY_GLOW_FILL,
  TEAL_GRADIENT,
} from '../ui/AccentGradientFill';
import { Text } from '../ui/Text';

const VARIANT_CONTAINER: Record<Exclude<RegistrationStatusIndicatorVariant, 'confirmed'>, string> =
  {
    waitlist: 'bg-stone-200',
    declined: 'border border-secondary-700 bg-surface-muted',
  };

const VARIANT_TEXT: Record<RegistrationStatusIndicatorVariant, string> = {
  waitlist: 'text-stone-700',
  confirmed: 'text-text-inverse',
  declined: 'text-secondary-900',
};

export interface RegistrationStatusIndicatorProps {
  label: string;
  variant: RegistrationStatusIndicatorVariant;
  className?: string;
}

/** Non-interactive registration status bar on tournament details (§7.3). */
export function RegistrationStatusIndicator({
  label,
  variant,
  className,
}: RegistrationStatusIndicatorProps): React.ReactElement {
  if (variant === 'confirmed') {
    return (
      <View
        pointerEvents="none"
        accessibilityRole="text"
        accessibilityLabel={label}
        style={[styles.confirmedOuter, SECONDARY_GLOW]}
        className={className}
      >
        <View style={styles.confirmedInner}>
          <AccentGradientFill stops={TEAL_GRADIENT} />
          <Text className={`font-sans-semibold text-sm ${VARIANT_TEXT.confirmed}`}>{label}</Text>
        </View>
      </View>
    );
  }

  return (
    <View
      pointerEvents="none"
      accessibilityRole="text"
      accessibilityLabel={label}
      className={`h-14 w-full items-center justify-center rounded-control ${VARIANT_CONTAINER[variant]} ${className ?? ''}`.trim()}
    >
      <Text className={`font-sans-semibold text-sm ${VARIANT_TEXT[variant]}`}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  confirmedOuter: {
    height: 56,
    width: '100%',
    borderRadius: radius,
    backgroundColor: SECONDARY_GLOW_FILL,
  },
  confirmedInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius,
    overflow: 'hidden',
  },
});
