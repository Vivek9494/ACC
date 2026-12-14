import {
  ACC_FIXED_TEAM_NAMES,
  TournamentFeesTrackerLayout,
  buildFeeTrackerCenterOptions,
  countFeeTrackerEntries,
  FEES_TRACKER_ALL_CENTERS,
  filterFeeTrackerGroupsByCenter,
  formatFeeAmountCents,
  moveFeeTrackerEntryToPaid,
  type TournamentFeeEntry,
  type TournamentFeeTeamGroup,
  type TournamentFeesTracker,
} from '@acc/types';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, SectionList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiRequestError, getTournamentFeesTracker, markTournamentFeePaid } from '../../../lib/api';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { RainbowChipTabBar } from '../../ui/RainbowChipTabBar';
import { ScreenHeader } from '../../ui/ScreenHeader';
import { Select } from '../../ui/Select';
import { FIELD_ORANGE } from '../../ui/fieldStyles';
import { Text } from '../../ui/Text';
import { FeePaidPlayerCard, FeeUnpaidPlayerCard } from './FeePlayerCard';

type FeesTab = 'paid' | 'remaining';

function groupKey(group: Pick<TournamentFeeTeamGroup, 'teamId' | 'teamName'>): string {
  return group.teamId ?? group.teamName;
}

function sortAccFeeTeams(
  teams: readonly { id: string; name: string }[],
): { id: string; name: string }[] {
  const order = new Map<string, number>(
    ACC_FIXED_TEAM_NAMES.map((name, index) => [name.toLowerCase(), index]),
  );
  return [...teams].sort((a, b) => {
    const ai = order.get(a.name.trim().toLowerCase()) ?? Number.MAX_SAFE_INTEGER;
    const bi = order.get(b.name.trim().toLowerCase()) ?? Number.MAX_SAFE_INTEGER;
    if (ai !== bi) {
      return ai - bi;
    }
    return a.name.localeCompare(b.name);
  });
}

export interface AccFeesTrackerScreenProps {
  tournamentId: string;
}

export function AccFeesTrackerScreen({ tournamentId }: AccFeesTrackerScreenProps): React.ReactElement {
  const router = useRouter();
  const [tab, setTab] = useState<FeesTab>('remaining');
  const [centerFilter, setCenterFilter] = useState<string>(FEES_TRACKER_ALL_CENTERS);
  const [selectedTeamKey, setSelectedTeamKey] = useState<string | null>(null);
  const [tracker, setTracker] = useState<TournamentFeesTracker | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!tournamentId) {
      return;
    }
    setLoading(true);
    try {
      const data = await getTournamentFeesTracker(tournamentId);
      setTracker(data);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not load fees.');
    } finally {
      setLoading(false);
    }
  }, [tournamentId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setCenterFilter(FEES_TRACKER_ALL_CENTERS);
    setSelectedTeamKey(null);
  }, [tournamentId]);

  const showCenterFilter = tracker?.layout === TournamentFeesTrackerLayout.GroupedByCenter;
  const showTeamTabs = tracker?.layout === TournamentFeesTrackerLayout.GroupedByTeam;

  const centerOptions = useMemo(
    () => (tracker && showCenterFilter ? buildFeeTrackerCenterOptions(tracker) : []),
    [showCenterFilter, tracker],
  );

  const selectedCenterId = useMemo(
    () => (centerFilter === FEES_TRACKER_ALL_CENTERS ? null : centerFilter),
    [centerFilter],
  );

  const filteredPaidGroups = useMemo(
    () => filterFeeTrackerGroupsByCenter(tracker?.paid ?? [], selectedCenterId),
    [selectedCenterId, tracker?.paid],
  );

  const filteredUnpaidGroups = useMemo(
    () => filterFeeTrackerGroupsByCenter(tracker?.unpaid ?? [], selectedCenterId),
    [selectedCenterId, tracker?.unpaid],
  );

  const paidCount = countFeeTrackerEntries(filteredPaidGroups);
  const unpaidCount = countFeeTrackerEntries(filteredUnpaidGroups);

  const tabOptions = useMemo(
    () => [
      { value: 'paid' as const, label: `Paid (${paidCount})` },
      { value: 'remaining' as const, label: `Unpaid (${unpaidCount})` },
    ],
    [paidCount, unpaidCount],
  );

  const groups = tab === 'paid' ? filteredPaidGroups : filteredUnpaidGroups;

  const teamTabOptions = useMemo(() => {
    if (!showTeamTabs || !tracker) {
      return [];
    }
    const map = new Map<string, { id: string; name: string }>();
    for (const group of [...tracker.paid, ...tracker.unpaid]) {
      const id = groupKey(group);
      if (!map.has(id)) {
        map.set(id, { id, name: group.teamName });
      }
    }
    return sortAccFeeTeams([...map.values()]).map((team) => ({
      value: team.id,
      label: team.name,
      emoji: '',
    }));
  }, [showTeamTabs, tracker]);

  useEffect(() => {
    if (teamTabOptions.length === 0) {
      setSelectedTeamKey(null);
      return;
    }
    setSelectedTeamKey((current) =>
      current != null && teamTabOptions.some((option) => option.value === current)
        ? current
        : (teamTabOptions[0]?.value ?? null),
    );
  }, [teamTabOptions]);

  const selectedTeamEntries = useMemo((): TournamentFeeEntry[] => {
    if (!showTeamTabs || selectedTeamKey == null) {
      return [];
    }
    const group = groups.find((entry) => groupKey(entry) === selectedTeamKey);
    return group?.entries ?? [];
  }, [groups, selectedTeamKey, showTeamTabs]);

  const feeSections = useMemo(
    () =>
      groups.map((group) => ({
        teamId: group.teamId,
        teamName: group.teamName,
        data: group.entries,
      })),
    [groups],
  );

  function confirmPay(entry: TournamentFeeEntry): void {
    const playerName = `${entry.firstName} ${entry.lastName}`;
    Alert.alert(
      `Mark ${playerName}'s fee as paid?`,
      formatFeeAmountCents(entry.amountCents),
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: () => {
            setBusyId(entry.id);
            void markTournamentFeePaid(tournamentId, entry.id)
              .then((paid) => {
                setTracker((current) =>
                  current ? moveFeeTrackerEntryToPaid(current, paid) : current,
                );
                setTab('paid');
                setError(null);
              })
              .catch((err: unknown) => {
                setError(err instanceof ApiRequestError ? err.message : 'Could not record payment.');
              })
              .finally(() => setBusyId(null));
          },
        },
      ],
    );
  }

  const showSectionHeaders =
    !showTeamTabs &&
    (tracker?.layout === TournamentFeesTrackerLayout.GroupedByTeam ||
      tracker?.layout === TournamentFeesTrackerLayout.GroupedByCenter) &&
    selectedCenterId == null;

  const emptyLabel =
    tab === 'paid' ? 'No players have paid fees yet.' : 'All players have paid their fees.';
  const teamEmptyLabel =
    tab === 'paid' ? 'No paid fees for this team yet.' : 'No unpaid fees for this team.';
  const isEmptyList =
    groups.length === 0 || groups.every((group) => group.entries.length === 0);

  function renderPlayerRow(item: TournamentFeeEntry): React.ReactElement {
    return tab === 'paid' ? (
      <View className="mb-3">
        <FeePaidPlayerCard entry={item} />
      </View>
    ) : (
      <View className="mb-3">
        <FeeUnpaidPlayerCard
          entry={item}
          busy={busyId === item.id}
          onPay={() => confirmPay(item)}
        />
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScreenHeader title="Fees Tracker" onBack={() => router.back()} />

      <View className="mx-4 mt-2 gap-3">
        {showCenterFilter && centerOptions.length > 1 ? (
          <Select
            label="Center"
            value={centerFilter}
            options={centerOptions}
            onChange={setCenterFilter}
            placeholder="All Centers"
          />
        ) : null}

        <View
          accessibilityRole="tablist"
          accessibilityLabel="Fees tracker status"
          className="w-full flex-row gap-3"
        >
          {tabOptions.map((option) => {
            const selected = tab === option.value;
            return (
              <View key={option.value} className="min-w-0 flex-1">
                <Button
                  variant={selected ? 'primary' : 'outline'}
                  label={option.label}
                  fullWidth
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => setTab(option.value)}
                />
              </View>
            );
          })}
        </View>

        {showTeamTabs && teamTabOptions.length > 0 ? (
          <RainbowChipTabBar
            options={teamTabOptions}
            value={selectedTeamKey}
            onChange={setSelectedTeamKey}
            accessibilityLabel="ACC team fees"
          />
        ) : null}
      </View>

      {loading ? (
        <View className="items-center py-16">
          <ActivityIndicator color={FIELD_ORANGE} />
        </View>
      ) : !tracker && error ? (
        <View className="px-4 py-5">
          <ErrorState message={error} onRetry={() => void load()} />
        </View>
      ) : tracker && showTeamTabs ? (
        selectedTeamEntries.length === 0 ? (
          <View className="px-4 py-5">
            {error ? <ErrorState message={error} /> : null}
            <EmptyState title={isEmptyList ? emptyLabel : teamEmptyLabel} />
          </View>
        ) : (
          <FlatList
            className="flex-1"
            contentContainerClassName="px-4 py-5 pb-28"
            data={selectedTeamEntries}
            extraData={busyId}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => renderPlayerRow(item)}
            ListHeaderComponent={error ? <ErrorState message={error} /> : null}
          />
        )
      ) : tracker && isEmptyList ? (
        <View className="px-4 py-5">
          {error ? <ErrorState message={error} /> : null}
          <EmptyState title={emptyLabel} />
        </View>
      ) : tracker ? (
        <SectionList
          className="flex-1"
          contentContainerClassName="px-4 py-5 pb-28"
          stickySectionHeadersEnabled={false}
          sections={feeSections}
          extraData={busyId}
          keyExtractor={(item) => item.id}
          renderSectionHeader={
            showSectionHeaders
              ? ({ section }) => (
                  <Text
                    className={`mb-3 font-sans-semibold text-xs uppercase tracking-wider text-primary ${
                      section.teamId === feeSections[0]?.teamId &&
                      section.teamName === feeSections[0]?.teamName
                        ? ''
                        : 'mt-6'
                    }`}
                  >
                    {section.teamName}
                  </Text>
                )
              : undefined
          }
          renderItem={({ item }) => renderPlayerRow(item)}
          ListHeaderComponent={error ? <ErrorState message={error} /> : null}
        />
      ) : null}
    </SafeAreaView>
  );
}
