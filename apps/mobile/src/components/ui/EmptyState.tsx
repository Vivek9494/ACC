import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Button, type ButtonVariant } from './Button';
import { Text } from './Text';

export interface EmptyStateProps {
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionVariant?: ButtonVariant;
  /** Optional illustration or icon above the title. */
  icon?: ReactNode;
  className?: string;
}

/**
 * Generic empty list / section state. Tournament detail tabs keep using
 * {@link TabEmptyState} (illustration-first); everywhere else use this.
 */
export function EmptyState({
  title,
  message,
  actionLabel,
  onAction,
  actionVariant = 'primary',
  icon,
  className,
}: EmptyStateProps): React.ReactElement {
  const showAction = Boolean(actionLabel && onAction);

  return (
    <View
      className={`items-center rounded-control border border-outline-variant bg-surface-container-lowest px-6 py-12 ${className ?? ''}`.trim()}
    >
      {icon ? <View className="mb-4">{icon}</View> : null}
      <Text className="text-center font-sans-semibold text-base text-on-surface">{title}</Text>
      {message ? (
        <Text className="mt-2 text-center font-sans text-sm text-on-surface-variant">{message}</Text>
      ) : null}
      {showAction ? (
        <Button
          variant={actionVariant}
          label={actionLabel}
          onPress={onAction}
          className="mt-6 w-full max-w-xs"
        />
      ) : null}
    </View>
  );
}
