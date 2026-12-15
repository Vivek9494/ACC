import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  isDefaultMatchListSort,
  matchListSortAccessibilityLabel,
  type MatchListSortPreference,
} from '@acc/types';
import { useEffect, useRef, useState, type ReactElement } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Image } from 'expo-image';

import { palette } from '@/theme/colors';
import { TYPE } from '@/theme/typography';
import { radius } from '../../theme/radius';
import { INPUT_SHADOW_STYLE } from '../ui/fieldStyles';
import { MarqueeText } from '../ui/MarqueeText';
import { Text } from '../ui/Text';
import type { MatchTeamFilterOption } from './MatchTeamFilterSheet';

const CONTROL_SIZE = 48;
const LOGO_SIZE = 24;
const SORT_DOT_SIZE = 8;

function teamInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return '?';
  }
  if (parts.length === 1) {
    return parts[0]!.slice(0, 2).toUpperCase();
  }
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

function ClosedTeamLogo({
  name,
  logoUrl,
}: {
  name: string;
  logoUrl: string | null;
}): ReactElement {
  const resolved = logoUrl?.trim() ? logoUrl.trim() : null;
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(resolved && !failed);

  return (
    <View style={styles.closedLogo}>
      {showImage && resolved ? (
        <Image
          source={{ uri: resolved }}
          style={styles.closedLogoImage}
          contentFit="cover"
          cachePolicy="memory-disk"
          onError={() => setFailed(true)}
          accessibilityLabel={`${name} logo`}
        />
      ) : (
        <Text style={styles.closedLogoInitials}>{teamInitials(name)}</Text>
      )}
    </View>
  );
}

export interface MatchTeamFilterSortBarProps {
  teams: readonly MatchTeamFilterOption[];
  selectedTeamId: string | null;
  sort: MatchListSortPreference;
  onOpenTeamPicker: () => void;
  onOpenSort: () => void;
  /** Brief toast copy after a sort change; cleared by the parent after display. */
  sortToast: string | null;
}

/** Closed team dropdown + sort button for the Matches tab. */
export function MatchTeamFilterSortBar({
  teams,
  selectedTeamId,
  sort,
  onOpenTeamPicker,
  onOpenSort,
  sortToast,
}: MatchTeamFilterSortBarProps): ReactElement {
  const selectedTeam =
    selectedTeamId == null ? null : teams.find((team) => team.id === selectedTeamId) ?? null;
  const label = selectedTeam?.name ?? 'All teams';
  const sortScale = useRef(new Animated.Value(1)).current;
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const showSortDot = !isDefaultMatchListSort(sort);

  useEffect(() => {
    if (!sortToast) {
      toastOpacity.setValue(0);
      return;
    }
    toastOpacity.setValue(0);
    Animated.sequence([
      Animated.timing(toastOpacity, { toValue: 1, duration: 120, useNativeDriver: true }),
      Animated.delay(1200),
      Animated.timing(toastOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start();
  }, [sortToast, toastOpacity]);

  function handleSortPress(): void {
    Animated.sequence([
      Animated.timing(sortScale, { toValue: 0.9, duration: 70, useNativeDriver: true }),
      Animated.timing(sortScale, { toValue: 1, duration: 100, useNativeDriver: true }),
    ]).start();
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    onOpenSort();
  }

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={onOpenTeamPicker}
        style={styles.dropdown}
        accessibilityRole="button"
        accessibilityLabel={`Filter by team, ${label}`}
      >
        {selectedTeam ? (
          <ClosedTeamLogo name={selectedTeam.name} logoUrl={selectedTeam.logoUrl} />
        ) : null}
        <MarqueeText
          text={label}
          align="left"
          style={styles.dropdownLabel}
          containerStyle={styles.dropdownLabelShell}
        />
        <Ionicons name="chevron-down" size={16} color={palette.navySecondary} />
      </Pressable>

      <Animated.View style={{ transform: [{ scale: sortScale }] }}>
        <Pressable
          onPress={handleSortPress}
          style={styles.sortButton}
          accessibilityRole="button"
          accessibilityLabel={`Sort matches, currently ${matchListSortAccessibilityLabel(sort)}`}
        >
          <MaterialIcons name="sort" size={20} color={palette.orange} />
          {showSortDot ? <View style={styles.sortDot} pointerEvents="none" /> : null}
        </Pressable>
      </Animated.View>

      {sortToast ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.toast, { opacity: toastOpacity }]}
        >
          <Text style={styles.toastText}>{sortToast}</Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dropdown: {
    flex: 1,
    minWidth: 0,
    height: CONTROL_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: '#DCEBEE',
    backgroundColor: '#FFFFFF',
    ...INPUT_SHADOW_STYLE,
  },
  closedLogo: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: LOGO_SIZE / 2,
    overflow: 'hidden',
    backgroundColor: palette.navyTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closedLogoImage: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
  },
  closedLogoInitials: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 9,
    color: palette.navy,
  },
  dropdownLabelShell: {
    flex: 1,
    minWidth: 0,
  },
  dropdownLabel: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: TYPE.body,
    lineHeight: 20,
    color: palette.navy,
  },
  sortButton: {
    width: CONTROL_SIZE,
    height: CONTROL_SIZE,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: '#DCEBEE',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...INPUT_SHADOW_STYLE,
  },
  sortDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: SORT_DOT_SIZE,
    height: SORT_DOT_SIZE,
    borderRadius: SORT_DOT_SIZE / 2,
    backgroundColor: '#FF7A0F',
  },
  toast: {
    position: 'absolute',
    right: 0,
    top: CONTROL_SIZE + 8,
    zIndex: 2,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius,
    backgroundColor: palette.navy,
  },
  toastText: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 12,
    lineHeight: 16,
    color: '#FFFFFF',
  },
});
