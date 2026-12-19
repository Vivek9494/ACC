import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text } from '@acc/ui';

export interface SectionCardProps {
  /** Orange icon rendered beside the heading. */
  icon?: ReactNode;
  heading?: string;
  children: ReactNode;
  className?: string;
}

/**
 * Grouped section with peach background and orange border — e.g. emergency contact.
 */
export function SectionCard({
  icon,
  heading,
  children,
  className,
}: SectionCardProps): React.ReactElement {
  return (
    <View
      className={`gap-4 rounded-control border border-primary-200 bg-primary-50 p-4 ${className ?? ''}`.trim()}
    >
      {heading ? (
        <View className="flex-row items-center gap-2">
          {icon}
          <Text variant="caption" className="font-sans-bold uppercase tracking-wider text-primary">
            {heading}
          </Text>
        </View>
      ) : null}
      <View className="gap-4">{children}</View>
    </View>
  );
}
