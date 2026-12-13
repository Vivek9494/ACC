import { View } from 'react-native';

import { Button } from './Button';
import { Text } from './Text';

export interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  /** Compact banner (lists) vs padded block (full section). Default banner. */
  compact?: boolean;
  className?: string;
}

/**
 * Shared load/action failure UI. Prefer this over one-off primary-50 error boxes
 * when a Retry is available (or omit onRetry for message-only).
 */
export function ErrorState({
  message,
  onRetry,
  retryLabel = 'Retry',
  compact = true,
  className,
}: ErrorStateProps): React.ReactElement {
  return (
    <View
      className={`rounded-control bg-error-container ${compact ? 'gap-2 px-4 py-3' : 'items-center gap-3 px-6 py-8'} ${className ?? ''}`.trim()}
    >
      <Text
        className={`font-sans text-sm text-error ${compact ? '' : 'text-center'}`.trim()}
      >
        {message}
      </Text>
      {onRetry ? (
        <Button
          variant="tertiary"
          label={retryLabel}
          onPress={onRetry}
          className={compact ? 'self-start px-4' : 'w-full max-w-xs'}
        />
      ) : null}
    </View>
  );
}
