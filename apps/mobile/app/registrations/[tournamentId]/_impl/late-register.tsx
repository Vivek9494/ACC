import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import type { CenterPlayerRosterEntry } from '@acc/types';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { PlayerAvatarWithStatus } from '../../../../src/components/tournament/verify-players/PlayerAvatarWithStatus';
import {
  AppBottomSheet,
  type AppBottomSheetHandle,
  EmptyState,
  TextInput,
  Text,
  FIELD_MUTED,
  FIELD_ORANGE,
  INPUT_SHADOW_STYLE,
} from '@acc/ui';
import {
  EMPTY_PLAYERS_ILLUSTRATION,
} from '../../../../src/components/ui/empty-state-illustrations';
import { KeyboardAwareFormContainer } from '../../../../src/components/ui/KeyboardAwareFormScrollView';
import { ScreenHeader } from '../../../../src/components/ui/ScreenHeader';
import { ApiRequestError, listLateRegisterCandidates } from '@acc/api-client';
import { useAuth } from '../../../../src/lib/auth-context';
import { tournamentSubpathHref } from '../../../../src/lib/tournament-detail-route';
import { tournamentIdFromParams } from '../../../../src/lib/tournament-route-params';
import { palette } from '../../../../src/theme/colors';
import { radius } from '../../../../src/theme/radius';
import { TYPE } from '../../../../src/theme/typography';

const CONTROL_SIZE = 48;

interface CenterFilterOption {
  id: string;
  name: string;
  count: number;
}

export default function LateRegisterPickerScreen(): React.ReactElement {
  const { user } = useAuth();
  const params = useLocalSearchParams<{ id?: string; tournamentId?: string; from?: string }>();
  const tournamentId = tournamentIdFromParams(params);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const filterSheetRef = useRef<AppBottomSheetHandle>(null);

  const [players, setPlayers] = useState<CenterPlayerRosterEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [centerId, setCenterId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!tournamentId) {
      return;
    }
    setLoading(true);
    try {
      const data = await listLateRegisterCandidates(tournamentId);
      setPlayers(data.players);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not load players.');
    } finally {
      setLoading(false);
    }
  }, [tournamentId]);

  useEffect(() => {
    void load();
  }, [load]);

  const centerOptions = useMemo((): CenterFilterOption[] => {
    const counts = new Map<string, CenterFilterOption>();
    for (const player of players) {
      const existing = counts.get(player.centerId);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(player.centerId, {
          id: player.centerId,
          name: player.centerName || 'Unknown center',
          count: 1,
        });
      }
    }
    return [...counts.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [players]);

  const filteredPlayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players.filter((player) => {
      if (centerId != null && player.centerId !== centerId) {
        return false;
      }
      if (!q) {
        return true;
      }
      const name = `${player.firstName} ${player.lastName}`.toLowerCase();
      const mobile = player.mobileNumber.toLowerCase();
      const center = player.centerName.toLowerCase();
      return name.includes(q) || mobile.includes(q) || center.includes(q);
    });
  }, [players, search, centerId]);

  const hasSearch = search.trim().length > 0;
  const hasCenterFilter = centerId != null;
  const hasActiveFilters = hasSearch || hasCenterFilter;
  const activeFilterCount = hasCenterFilter ? 1 : 0;

  function selectPlayer(player: CenterPlayerRosterEntry): void {
    router.push(
      tournamentSubpathHref(user, tournamentId, 'registrations/register', {
        onBehalfOfUserId: player.userId,
        firstName: player.firstName,
        lastName: player.lastName,
        centerId: player.centerId,
        lateRegister: '1',
        ...(params.from ? { from: params.from } : {}),
      }),
    );
  }

  function clearFilters(): void {
    setSearch('');
    setCenterId(null);
  }

  function openFilterSheet(): void {
    filterSheetRef.current?.present();
  }

  function pickCenter(nextCenterId: string | null): void {
    setCenterId(nextCenterId);
    filterSheetRef.current?.dismiss();
  }

  const emptyTitle =
    players.length === 0 ? 'All players registered' : 'No players found';
  const emptyDescription =
    players.length === 0
      ? 'Every eligible player is already registered.'
      : 'Try a different name or clear filters.';

  const listEmpty = (
    <View className="flex-1 items-center justify-center px-2 py-8">
      <EmptyState
        image={EMPTY_PLAYERS_ILLUSTRATION}
        imageSize={120}
        title={emptyTitle}
        description={emptyDescription}
        padForTabBar={false}
        className="px-0"
        action={
          players.length > 0 && hasActiveFilters ? (
            <Pressable
              onPress={clearFilters}
              accessibilityRole="button"
              accessibilityLabel="Clear filters"
              hitSlop={8}
              className="active:opacity-70"
            >
              <Text className="font-sans-semibold text-sm text-secondary">Clear filters</Text>
            </Pressable>
          ) : undefined
        }
      />
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScreenHeader
        title="Add Player"
        subtitle="Select a player who missed registration."
        onBack={() => router.back()}
      />

      <KeyboardAwareFormContainer className="flex-1">
        <View className="px-4 pb-3 pt-4">
          <View className="flex-row items-center gap-3">
            <View className="min-w-0 flex-1">
              <TextInput
                placeholder="Search players…"
                value={search}
                onChangeText={setSearch}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                containerClassName="mb-0"
                style={{ height: CONTROL_SIZE }}
                leadingIcon={<Ionicons name="search" size={18} color={FIELD_MUTED} />}
              />
            </View>
            <Pressable
              onPress={openFilterSheet}
              accessibilityRole="button"
              accessibilityLabel={
                activeFilterCount > 0
                  ? `Filters, ${activeFilterCount} active`
                  : 'Show player filters'
              }
              style={styles.filterButton}
              className="active:opacity-70"
            >
              <MaterialIcons name="filter-list" size={20} color={FIELD_ORANGE} />
              {activeFilterCount > 0 ? (
                <View style={styles.filterBadge}>
                  <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
                </View>
              ) : null}
            </Pressable>
          </View>
        </View>

        {loading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color={FIELD_ORANGE} />
          </View>
        ) : error ? (
          <View className="flex-1 items-center justify-center px-6">
            <Text className="text-center font-sans text-base text-primary">{error}</Text>
          </View>
        ) : (
          <FlatList
            className="flex-1"
            data={filteredPlayers}
            keyExtractor={(item) => item.userId}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={listEmpty}
            renderItem={({ item: player }) => (
              <Pressable
                onPress={() => selectPlayer(player)}
                className="flex-row items-center gap-3 rounded-control border border-outline-variant bg-surface px-4 py-3 active:opacity-90"
                style={INPUT_SHADOW_STYLE}
              >
                <PlayerAvatarWithStatus
                  firstName={player.firstName}
                  profilePhotoUrl={player.profilePhotoUrl}
                  size="sm"
                />
                <View className="min-w-0 flex-1">
                  <Text className="font-sans-bold text-base text-on-surface">
                    {player.firstName} {player.lastName}
                  </Text>
                  <Text className="font-sans text-sm text-on-surface-variant">
                    {player.centerName || player.mobileNumber}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={FIELD_ORANGE} />
              </Pressable>
            )}
          />
        )}
      </KeyboardAwareFormContainer>

      <AppBottomSheet ref={filterSheetRef} snapPoints={['50%']} wrapInBottomSheetView={false}>
        <View style={styles.sheetContent}>
          <Text style={styles.sheetTitle}>Filter by center</Text>
        </View>
        <BottomSheetScrollView
          contentContainerStyle={[
            styles.sheetContent,
            { paddingBottom: Math.max(insets.bottom, 12) },
          ]}
        >
          <Pressable
            onPress={() => pickCenter(null)}
            style={[styles.sheetRow, centerId == null && styles.sheetRowSelected]}
            accessibilityRole="button"
            accessibilityState={{ selected: centerId == null }}
          >
            <Text style={styles.sheetRowLabel} numberOfLines={1}>
              All centers
            </Text>
            {centerId == null ? (
              <Ionicons name="checkmark" size={20} color={palette.teal} />
            ) : null}
          </Pressable>
          {centerOptions.map((option) => {
            const selected = centerId === option.id;
            return (
              <Pressable
                key={option.id}
                onPress={() => pickCenter(option.id)}
                style={[styles.sheetRow, selected && styles.sheetRowSelected]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <View style={styles.sheetRowMain}>
                  <Text style={styles.sheetRowLabel} numberOfLines={1}>
                    {option.name}
                  </Text>
                </View>
                <Text style={styles.sheetRowCount}>
                  {option.count === 1 ? '1 player' : `${option.count} players`}
                </Text>
                {selected ? (
                  <Ionicons name="checkmark" size={20} color={palette.teal} />
                ) : null}
              </Pressable>
            );
          })}
        </BottomSheetScrollView>
      </AppBottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  filterButton: {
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
  filterBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 9999,
    backgroundColor: '#FF7A0F',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  filterBadgeText: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 10,
    lineHeight: 12,
    color: '#FFFFFF',
  },
  listContent: {
    flexGrow: 1,
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  sheetContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
  },
  sheetTitle: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: TYPE.section,
    lineHeight: 24,
    color: palette.navy,
    textAlign: 'center',
    marginBottom: 8,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius,
  },
  sheetRowSelected: {
    backgroundColor: palette.tealTint,
  },
  sheetRowMain: {
    flex: 1,
    minWidth: 0,
  },
  sheetRowLabel: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: TYPE.body,
    lineHeight: 20,
    color: palette.navy,
  },
  sheetRowCount: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: palette.navyMuted,
  },
});
