import { Ionicons } from '@expo/vector-icons';
import {
  BottomSheetScrollView,
  BottomSheetTextInput,
} from '@gorhom/bottom-sheet';
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';

import { palette } from '@/theme/colors';
import { TYPE } from '@/theme/typography';
import { radius } from '../../theme/radius';
import { AppBottomSheet, type AppBottomSheetHandle } from '../ui/AppBottomSheet';
import { Text } from '../ui/Text';

export const MATCH_TEAM_FILTER_ALL = 'all' as const;

export interface MatchTeamFilterOption {
  id: string;
  name: string;
  logoUrl: string | null;
  matchCount: number;
}

export interface MatchTeamFilterSheetHandle {
  present: () => void;
  dismiss: () => void;
}

export interface MatchTeamFilterSheetProps {
  teams: readonly MatchTeamFilterOption[];
  selectedTeamId: string | null;
  onSelect: (teamId: string | null) => void;
}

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

function SheetTeamLogo({
  name,
  logoUrl,
  size,
}: {
  name: string;
  logoUrl: string | null;
  size: number;
}): ReactElement {
  const resolved = logoUrl?.trim() ? logoUrl.trim() : null;
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [resolved]);
  const showImage = Boolean(resolved && !failed);

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
        backgroundColor: palette.navyTint,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {showImage && resolved ? (
        <Image
          source={{ uri: resolved }}
          style={{ width: size, height: size }}
          contentFit="cover"
          cachePolicy="memory-disk"
          onError={() => setFailed(true)}
          accessibilityLabel={`${name} logo`}
        />
      ) : (
        <Text
          style={{
            fontFamily: 'Montserrat_600SemiBold',
            fontSize: size >= 32 ? 12 : 10,
            color: palette.navy,
          }}
        >
          {teamInitials(name)}
        </Text>
      )}
    </View>
  );
}

function matchCountLabel(count: number): string {
  return count === 1 ? '1 match' : `${count} matches`;
}

/** Slide-up team picker for the Matches tab filter. */
export const MatchTeamFilterSheet = forwardRef<
  MatchTeamFilterSheetHandle,
  MatchTeamFilterSheetProps
>(function MatchTeamFilterSheet({ teams, selectedTeamId, onSelect }, ref): ReactElement {
  const sheetRef = useRef<AppBottomSheetHandle>(null);
  const [query, setQuery] = useState('');
  const showSearch = teams.length > 8;

  useImperativeHandle(
    ref,
    () => ({
      present: () => {
        setQuery('');
        sheetRef.current?.present();
      },
      dismiss: () => sheetRef.current?.dismiss(),
    }),
    [],
  );

  const filteredTeams = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return teams;
    }
    return teams.filter((team) => team.name.toLowerCase().includes(q));
  }, [query, teams]);

  const handlePick = useCallback(
    (teamId: string | null) => {
      onSelect(teamId);
      sheetRef.current?.dismiss();
    },
    [onSelect],
  );

  const allSelected = selectedTeamId == null;

  return (
    <AppBottomSheet ref={sheetRef} maxDynamicContentSizeFraction={0.85}>
      <View style={styles.content}>
        <Text style={styles.title}>Select Team</Text>

        {showSearch ? (
          <BottomSheetTextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search teams"
            placeholderTextColor={palette.navyMuted}
            style={styles.search}
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="while-editing"
          />
        ) : null}

        <BottomSheetScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable
            onPress={() => handlePick(null)}
            style={[styles.row, allSelected && styles.rowSelected]}
            accessibilityRole="button"
            accessibilityState={{ selected: allSelected }}
          >
            <View style={styles.rowMain}>
              <Text style={styles.rowLabel} numberOfLines={1}>
                All teams
              </Text>
            </View>
            {allSelected ? (
              <Ionicons name="checkmark" size={20} color={palette.teal} />
            ) : null}
          </Pressable>

          {filteredTeams.map((team) => {
            const selected = selectedTeamId === team.id;
            return (
              <Pressable
                key={team.id}
                onPress={() => handlePick(team.id)}
                style={[styles.row, selected && styles.rowSelected]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <SheetTeamLogo name={team.name} logoUrl={team.logoUrl} size={32} />
                <View style={styles.rowMain}>
                  <Text style={styles.rowLabel} numberOfLines={1}>
                    {team.name}
                  </Text>
                </View>
                <Text style={styles.rowCount}>{matchCountLabel(team.matchCount)}</Text>
                {selected ? (
                  <Ionicons name="checkmark" size={20} color={palette.teal} style={styles.check} />
                ) : null}
              </Pressable>
            );
          })}
        </BottomSheetScrollView>
      </View>
    </AppBottomSheet>
  );
});

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 12,
  },
  title: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: TYPE.section,
    lineHeight: 24,
    color: palette.navy,
    textAlign: 'center',
  },
  search: {
    height: 44,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: '#DCEBEE',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    fontFamily: 'Montserrat_400Regular',
    fontSize: TYPE.body,
    color: palette.navy,
  },
  list: {
    maxHeight: 420,
  },
  listContent: {
    paddingBottom: 8,
    gap: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius,
  },
  rowSelected: {
    backgroundColor: palette.tealTint,
  },
  rowMain: {
    flex: 1,
    minWidth: 0,
  },
  rowLabel: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: TYPE.body,
    lineHeight: 20,
    color: palette.navy,
  },
  rowCount: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: palette.navyMuted,
  },
  check: {
    marginLeft: 4,
  },
});
