import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Button } from '../ui/Button';
import { Text } from '../ui/Text';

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
}: ActionCardProps): React.ReactElement {
  const urgent = urgency === 'urgent';

  return (
    <View
      className={`gap-2 rounded-control border p-4 ${
        urgent ? 'border-error bg-error-container' : 'border-primary bg-primary-container/40'
      }`}
    >
      {eyebrow ? (
        <Text className="font-sans-medium text-xs uppercase tracking-wider text-on-surface-variant">
          {eyebrow}
        </Text>
      ) : null}
      <Text className={`font-sans-bold text-lg ${urgent ? 'text-error' : 'text-primary'}`}>
        {title}
      </Text>
      {children}
      <Button label={actionLabel} onPress={onAction} disabled={actionDisabled} />
    </View>
  );
}
