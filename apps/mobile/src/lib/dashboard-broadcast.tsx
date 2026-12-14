import type { ReactNode } from 'react';
import { View } from 'react-native';

import type { ActiveBroadcast } from '@acc/types';

import { BroadcastBanner } from '../components/dashboard/BroadcastBanner';

/**
 * Pulls the next dashboard section closer: scaffold `gap-6` (24) plus MoM
 * `marginTop` (16) reads too open under the announcement card.
 */
const BROADCAST_TO_NEXT_SECTION_PULL = -28;

/** Prepends the broadcast banner when a message is active. */
export function prependBroadcastSection(
  sections: ReactNode[],
  broadcast: ActiveBroadcast | null,
): ReactNode[] {
  if (!broadcast) {
    return sections;
  }
  return [
    <View key="broadcast" style={{ marginBottom: BROADCAST_TO_NEXT_SECTION_PULL }}>
      <BroadcastBanner broadcast={broadcast} />
    </View>,
    ...sections,
  ];
}
