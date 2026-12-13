import {
  groupTournamentBrowseEntries,
  isProvinceExempt,
  type AuthUser,
  type CenterSummary,
  type ProvinceSummary,
  type TournamentBrowseEntry,
  type TournamentSummary,
} from '@acc/types';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter, type Router } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type ListRenderItemInfo,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '../ui/Button';
import { CircularAddButton } from '../ui/CircularAddButton';
import { ErrorState } from '../ui/ErrorState';
import { KeyboardAwareFormContainer } from '../ui/KeyboardAwareFormScrollView';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Text } from '../ui/Text';
import { TextInput } from '../ui/TextInput';
import { TournamentDashboardCard } from '../ui/TournamentDashboardCard';
import { FIELD_MUTED, FIELD_ORANGE } from '../ui/fieldStyles';
import {
  ApiRequestError,
  getCenters,
  getProvinces,
  listTournamentBrowseEntries,
} from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import {
  canCreateTournament,
  canCreateTournamentRole,
  NO_PROVINCE_CREATE_MESSAGE,
  shouldWarnMissingProvince,
} from '../../lib/can-create-tournament';
import { tournamentDetailHref, tournamentNewHref } from '../../lib/tournament-detail-route';
import { radius } from '../../theme/radius';
import {
  fireTournamentBrowseTabHaptic,
  TOURNAMENT_BROWSE_TAB_LABELS,
  TOURNAMENT_BROWSE_TABS,
  TournamentBrowseTabBar,
  type TournamentBrowseTabKey,
} from './TournamentBrowseTabBar';
import {
  TournamentFiltersSheet,
  type TournamentFiltersSheetHandle,
} from './TournamentFiltersSheet';
import {
  ballTypeFilterLabel,
  countActiveTournamentListFilters,
  EMPTY_TOURNAMENT_LIST_FILTERS,
  filterTournamentBrowseEntries,
  tournamentListFilterHasValues,
  type TournamentListFilters,
} from './tournament-list-filters';

const TAB_GAP = 16;
const STICKY_BG = '#F5FEFE';
const LIST_H_PAD = 16;
const CARD_BODY = 136;
const CARD_GAP = 12;

/** Session-only remembered tab while the app stays open. */
let rememberedBrowseTab: TournamentBrowseTabKey | null = null;

function emptyCopy(tab: TournamentBrowseTabKey): {
  icon: string;
  title: string;
  message?: string;
} {
  if (tab === 'live') {
    return {
      icon: '🏏',
      title: 'No live tournaments right now',
      message: 'Live tournaments will show up here once they start.',
    };
  }
  if (tab === 'completed') {
    return {
      icon: '🏆',
      title: 'No completed tournaments yet',
    };
  }
  return {
    icon: '',
    title: 'No cancelled tournaments',
    message: "That's a good thing.",
  };
}

function estimateCardStride(pageWidth: number): number {
  const contentWidth = Math.max(pageWidth - LIST_H_PAD * 2, 1);
  return contentWidth * (9 / 16) + CARD_BODY + CARD_GAP;
}

function TournamentCardSkeleton(): React.ReactElement {
  return (
    <View style={styles.skeletonCard}>
      <View style={styles.skeletonBanner} />
      <View style={styles.skeletonBody}>
        <View style={styles.skeletonLineWide} />
        <View style={styles.skeletonLineNarrow} />
      </View>
    </View>
  );
}

interface BrowseCardRowProps {
  tournament: TournamentSummary;
  cancelled: boolean;
  user: AuthUser | null;
  router: Router;
  hardwareTexture: boolean;
}

const BrowseCardRow = memo(function BrowseCardRow({
  tournament,
  cancelled,
  user,
  router,
  hardwareTexture,
}: BrowseCardRowProps): React.ReactElement {
  const onPress = useCallback(() => {
    if (user) {
      router.push(tournamentDetailHref(user, tournament.id));
    }
  }, [router, tournament.id, user]);

  return (
    <View style={styles.cardWrap}>
      <TournamentDashboardCard
        tournament={tournament}
        cancelled={cancelled}
        onPress={onPress}
        hardwareTexture={hardwareTexture}
      />
    </View>
  );
});

interface TabPageProps {
  tab: TournamentBrowseTabKey;
  tabIndex: number;
  pageWidth: number;
  data: TournamentBrowseEntry[];
  visited: boolean;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  hardwareTexture: boolean;
  hasSearchQuery: boolean;
  hasAppliedFilters: boolean;
  searchQuery: string;
  counts: Record<TournamentBrowseTabKey, number>;
  allowCreate: boolean;
  user: AuthUser | null;
  router: Router;
  activeIndexSV: SharedValue<number>;
  listScrollY: SharedValue<number>;
  onRefresh: () => void;
  onRetry: () => void;
  onGoToTab: (tab: TournamentBrowseTabKey) => void;
  onCreate: () => void;
  recordOffset: (tab: TournamentBrowseTabKey, y: number) => void;
}

const TournamentBrowseTabPage = memo(function TournamentBrowseTabPage({
  tab,
  tabIndex,
  pageWidth,
  data,
  visited,
  loading,
  refreshing,
  error,
  hardwareTexture,
  hasSearchQuery,
  hasAppliedFilters,
  searchQuery,
  counts,
  allowCreate,
  user,
  router,
  activeIndexSV,
  listScrollY,
  onRefresh,
  onRetry,
  onGoToTab,
  onCreate,
  recordOffset,
}: TabPageProps): React.ReactElement {
  const stride = estimateCardStride(pageWidth);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      const y = event.contentOffset.y;
      if (activeIndexSV.value === tabIndex) {
        listScrollY.value = y;
      }
    },
  });

  const onScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      recordOffset(tab, event.nativeEvent.contentOffset.y);
    },
    [recordOffset, tab],
  );

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<TournamentBrowseEntry>) => (
      <BrowseCardRow
        tournament={item.tournament}
        cancelled={item.cancelled}
        user={user}
        router={router}
        hardwareTexture={hardwareTexture}
      />
    ),
    [hardwareTexture, router, user],
  );

  const keyExtractor = useCallback((item: TournamentBrowseEntry) => item.tournament.id, []);

  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({
      length: stride,
      offset: stride * index,
      index,
    }),
    [stride],
  );

  const otherTab = useMemo(() => {
    if (!hasSearchQuery) {
      return null;
    }
    for (const key of TOURNAMENT_BROWSE_TABS) {
      if (key !== tab && counts[key] > 0) {
        return { tab: key, count: counts[key] };
      }
    }
    return null;
  }, [counts, hasSearchQuery, tab]);

  const listEmpty = useMemo(() => {
    if (error) {
      return (
        <View className="px-0 pt-2">
          <ErrorState message={error} onRetry={onRetry} />
        </View>
      );
    }
    if (loading) {
      return null;
    }
    const copy = emptyCopy(tab);
    if (otherTab && (hasSearchQuery || hasAppliedFilters)) {
      return (
        <View style={styles.emptyWrap}>
          <Pressable
            onPress={() => onGoToTab(otherTab.tab)}
            accessibilityRole="button"
            accessibilityLabel={`Show ${otherTab.count} results in ${TOURNAMENT_BROWSE_TAB_LABELS[otherTab.tab]}`}
          >
            <Text style={styles.emptyTitle}>
              {`No ${TOURNAMENT_BROWSE_TAB_LABELS[tab].toLowerCase()} tournaments match "${searchQuery}".`}
            </Text>
            <Text style={styles.emptyHint}>
              {`${otherTab.count} result${otherTab.count === 1 ? '' : 's'} in ${TOURNAMENT_BROWSE_TAB_LABELS[otherTab.tab]} →`}
            </Text>
          </Pressable>
        </View>
      );
    }
    return (
      <View style={styles.emptyWrap}>
        {copy.icon ? <Text style={styles.emptyIcon}>{copy.icon}</Text> : null}
        <Text style={styles.emptyTitle}>{copy.title}</Text>
        {copy.message ? <Text style={styles.emptyMessage}>{copy.message}</Text> : null}
        {tab === 'live' && allowCreate ? (
          <Button
            label="Create Tournament"
            variant="secondary"
            className="mt-6 w-full max-w-xs"
            onPress={onCreate}
          />
        ) : null}
      </View>
    );
  }, [
    allowCreate,
    error,
    hasAppliedFilters,
    hasSearchQuery,
    loading,
    onCreate,
    onGoToTab,
    onRetry,
    otherTab,
    searchQuery,
    tab,
  ]);

  if (!visited) {
    return <View style={{ width: pageWidth }} />;
  }

  if (loading && data.length === 0) {
    return (
      <View style={{ width: pageWidth, paddingHorizontal: LIST_H_PAD }}>
        <TournamentCardSkeleton />
        <View style={{ height: 12 }} />
        <TournamentCardSkeleton />
      </View>
    );
  }

  return (
    <Animated.FlatList
      style={{ width: pageWidth }}
      data={data}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      getItemLayout={getItemLayout}
      initialNumToRender={4}
      windowSize={5}
      maxToRenderPerBatch={4}
      updateCellsBatchingPeriod={50}
      removeClippedSubviews={Platform.OS === 'android'}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={[
        styles.listContent,
        data.length === 0 ? styles.listContentEmpty : null,
      ]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={FIELD_ORANGE} />
      }
      onScroll={onScroll}
      onMomentumScrollEnd={onScrollEnd}
      onScrollEndDrag={onScrollEnd}
      scrollEventThrottle={16}
      ListEmptyComponent={listEmpty}
    />
  );
});

/** Shared Tournaments tab — Live / Completed / Cancelled pages, permission-gated actions. */
export function TournamentsListScreen(): React.ReactElement {
  const router = useRouter();
  const { user, isAuthReady, userFromServer, whenAuthReady } = useAuth();
  const userRef = useRef(user);
  const authReadyRef = useRef(isAuthReady);
  const userFromServerRef = useRef(userFromServer);
  userRef.current = user;
  authReadyRef.current = isAuthReady;
  userFromServerRef.current = userFromServer;
  const isAdmin = isProvinceExempt(user);
  const [entries, setEntries] = useState<TournamentBrowseEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [appliedFilters, setAppliedFilters] = useState<TournamentListFilters>(EMPTY_TOURNAMENT_LIST_FILTERS);
  const [provinces, setProvinces] = useState<ProvinceSummary[]>([]);
  const [centers, setCenters] = useState<CenterSummary[]>([]);
  const [filterYears, setFilterYears] = useState<number[]>([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TournamentBrowseTabKey>(
    () => rememberedBrowseTab ?? 'live',
  );
  const [pageWidth, setPageWidth] = useState(0);
  const [defaultTabReady, setDefaultTabReady] = useState(rememberedBrowseTab != null);
  const [pagerDragging, setPagerDragging] = useState(false);
  const [visited, setVisited] = useState<Record<TournamentBrowseTabKey, boolean>>(() => {
    const initial = rememberedBrowseTab ?? 'live';
    return { live: initial === 'live', completed: initial === 'completed', cancelled: initial === 'cancelled' };
  });

  const pagerRef = useRef<Animated.ScrollView | null>(null);
  const listOffsets = useRef<Record<TournamentBrowseTabKey, number>>({
    live: 0,
    completed: 0,
    cancelled: 0,
  });

  const pagerProgress = useSharedValue(TOURNAMENT_BROWSE_TABS.indexOf(activeTab));
  const pageWidthSV = useSharedValue(0);
  const listScrollY = useSharedValue(0);
  const searchHeightSV = useSharedValue(0);
  const activeIndexSV = useSharedValue(TOURNAMENT_BROWSE_TABS.indexOf(activeTab));

  // Server already applied province/center/year/ballType; client only searches by name/scope.
  const filteredEntries = useMemo(
    () => filterTournamentBrowseEntries(entries, search, EMPTY_TOURNAMENT_LIST_FILTERS),
    [entries, search],
  );
  const sections = useMemo(() => groupTournamentBrowseEntries(filteredEntries), [filteredEntries]);

  const tabData = useMemo(() => {
    const live = [...sections.live, ...sections.upcoming].sort((a, b) =>
      b.tournament.startAt.localeCompare(a.tournament.startAt),
    );
    return {
      live,
      completed: sections.completed,
      cancelled: sections.cancelled,
    };
  }, [sections]);

  const counts = useMemo(
    () => ({
      live: tabData.live.length,
      completed: tabData.completed.length,
      cancelled: tabData.cancelled.length,
    }),
    [tabData],
  );

  const hasSearchQuery = search.trim().length > 0;
  const hasAppliedFilters = tournamentListFilterHasValues(appliedFilters);
  const roleCanCreate = canCreateTournamentRole(user);
  const allowCreate = roleCanCreate;
  const searchQuery = search.trim();

  const years = useMemo(() => {
    if (filterYears.length > 0) {
      return filterYears;
    }
    return [...new Set(entries.map((entry) => entry.tournament.year))].sort((a, b) => b - a);
  }, [entries, filterYears]);

  const activeFilterCount = countActiveTournamentListFilters(
    isAdmin
      ? appliedFilters
      : { ...appliedFilters, provinceId: null },
  );

  const loadGeography = useCallback(async () => {
    setGeoLoading(true);
    setGeoError(null);
    try {
      if (isAdmin) {
        const [provinceRows, centerRows] = await Promise.all([getProvinces(), getCenters()]);
        setProvinces(provinceRows);
        setCenters(centerRows);
      } else if (user?.provinceId) {
        const centerRows = await getCenters(user.provinceId);
        setProvinces([]);
        setCenters(centerRows);
      } else {
        setProvinces([]);
        setCenters([]);
      }
    } catch (err: unknown) {
      console.error('Failed to load tournament filter geography', err);
      setGeoError("Couldn't load provinces and centers.");
      setProvinces([]);
      setCenters([]);
    } finally {
      setGeoLoading(false);
    }
  }, [isAdmin, user?.provinceId]);

  useEffect(() => {
    void loadGeography();
  }, [loadGeography]);

  const load = useCallback(async (opts?: { refresh?: boolean }) => {
    if (opts?.refresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const browseFilters = isAdmin
        ? appliedFilters
        : { ...appliedFilters, provinceId: null };
      const list = await listTournamentBrowseEntries(browseFilters);
      setEntries(list);
      if (!tournamentListFilterHasValues(browseFilters)) {
        setFilterYears(
          [...new Set(list.map((entry) => entry.tournament.year))].sort((a, b) => b - a),
        );
      }
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not load tournaments.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [appliedFilters, isAdmin]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Default tab once — no bidirectional pager sync loop.
  useEffect(() => {
    if (defaultTabReady || loading || error) {
      return;
    }
    const next: TournamentBrowseTabKey =
      rememberedBrowseTab ?? (sections.live.length > 0 ? 'live' : 'completed');
    rememberedBrowseTab = next;
    setActiveTab(next);
    activeIndexSV.value = TOURNAMENT_BROWSE_TABS.indexOf(next);
    pagerProgress.value = TOURNAMENT_BROWSE_TABS.indexOf(next);
    setVisited((prev) => ({ ...prev, [next]: true }));
    setDefaultTabReady(true);
    if (pageWidth > 0) {
      const index = TOURNAMENT_BROWSE_TABS.indexOf(next);
      pagerRef.current?.scrollTo({ x: index * pageWidth, animated: false });
    }
  }, [
    activeIndexSV,
    defaultTabReady,
    error,
    loading,
    pageWidth,
    pagerProgress,
    sections.live.length,
  ]);

  const settleTab = useCallback((tab: TournamentBrowseTabKey) => {
    rememberedBrowseTab = tab;
    const index = TOURNAMENT_BROWSE_TABS.indexOf(tab);
    activeIndexSV.value = index;
    setActiveTab((prev) => {
      if (prev !== tab) {
        fireTournamentBrowseTabHaptic();
      }
      return tab;
    });
    setVisited((prev) => (prev[tab] ? prev : { ...prev, [tab]: true }));
    listScrollY.value = listOffsets.current[tab];
  }, [activeIndexSV, listScrollY]);

  const goToTab = useCallback(
    (tab: TournamentBrowseTabKey) => {
      // Mount the destination page before the scroll so it isn't empty mid-swipe.
      setVisited((prev) => (prev[tab] ? prev : { ...prev, [tab]: true }));
      const index = TOURNAMENT_BROWSE_TABS.indexOf(tab);
      const width = pageWidthSV.value || pageWidth;
      if (width > 0) {
        pagerRef.current?.scrollTo({ x: index * width, animated: true });
      }
      // activeTab updates only after the page settles (onMomentumScrollEnd).
    },
    [pageWidth, pageWidthSV],
  );

  const onRefresh = useCallback(() => {
    void load({ refresh: true });
  }, [load]);

  const onRetry = useCallback(() => {
    void load();
  }, [load]);

  const onCreate = useCallback(() => {
    void (async () => {
      if (!authReadyRef.current) {
        await whenAuthReady();
      }
      const latest = userRef.current;
      const ready = authReadyRef.current;
      const fromServer = userFromServerRef.current;
      if (__DEV__) {
        console.log('[auth] before canCreateTournament', {
          provinceId: latest?.provinceId ?? null,
          provinceName: latest?.provinceName ?? null,
          ready,
          fromServer,
        });
      }
      if (shouldWarnMissingProvince(latest, { isAuthReady: ready, userFromServer: fromServer })) {
        Alert.alert('Cannot create tournament', NO_PROVINCE_CREATE_MESSAGE);
        return;
      }
      if (!canCreateTournament(latest)) {
        return;
      }
      router.push(tournamentNewHref(latest));
    })();
  }, [router, whenAuthReady]);

  const recordOffset = useCallback((tab: TournamentBrowseTabKey, y: number) => {
    listOffsets.current[tab] = y;
  }, []);

  const filtersSheetRef = useRef<TournamentFiltersSheetHandle>(null);

  const openFiltersSheet = useCallback(() => {
    filtersSheetRef.current?.present();
  }, []);

  const handleApplyFilters = useCallback((next: TournamentListFilters) => {
    setAppliedFilters(
      isAdmin ? next : { ...next, provinceId: null },
    );
  }, [isAdmin]);

  const removeFilter = useCallback((key: keyof TournamentListFilters) => {
    setAppliedFilters((current) => {
      const next = { ...current, [key]: null };
      if (key === 'provinceId') {
        next.centerId = null;
      }
      return next;
    });
  }, []);

  const activeFilterChips = useMemo(() => {
    const chips: { key: keyof TournamentListFilters; label: string }[] = [];
    if (isAdmin && appliedFilters.provinceId) {
      const name =
        provinces.find((p) => p.id === appliedFilters.provinceId)?.name ?? 'Province';
      chips.push({ key: 'provinceId', label: name });
    }
    if (appliedFilters.centerId) {
      const name = centers.find((c) => c.id === appliedFilters.centerId)?.name ?? 'Center';
      chips.push({ key: 'centerId', label: name });
    }
    if (appliedFilters.year != null) {
      chips.push({ key: 'year', label: String(appliedFilters.year) });
    }
    if (appliedFilters.ballType) {
      chips.push({ key: 'ballType', label: ballTypeFilterLabel(appliedFilters.ballType) });
    }
    return chips;
  }, [appliedFilters, centers, isAdmin, provinces]);

  function handleSearchLayout(event: LayoutChangeEvent): void {
    searchHeightSV.value = event.nativeEvent.layout.height;
  }

  function handlePagerLayout(event: LayoutChangeEvent): void {
    const width = event.nativeEvent.layout.width;
    if (width <= 0) {
      return;
    }
    pageWidthSV.value = width;
    setPageWidth((prev) => (Math.abs(prev - width) < 0.5 ? prev : width));
  }

  const markDragging = useCallback((dragging: boolean) => {
    setPagerDragging(dragging);
  }, []);

  const prefetchNeighborTabs = useCallback((index: number) => {
    setVisited((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const i of [index - 1, index, index + 1]) {
        const tab = TOURNAMENT_BROWSE_TABS[i];
        if (tab && !next[tab]) {
          next[tab] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, []);

  const onPagerScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      const width = pageWidthSV.value;
      if (width > 0) {
        pagerProgress.value = event.contentOffset.x / width;
      }
    },
    onBeginDrag: () => {
      runOnJS(markDragging)(true);
      runOnJS(prefetchNeighborTabs)(Math.round(activeIndexSV.value));
    },
  });

  const onPagerMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      setPagerDragging(false);
      const width = pageWidth || pageWidthSV.value;
      if (width <= 0) {
        return;
      }
      const index = Math.round(event.nativeEvent.contentOffset.x / width);
      const tab = TOURNAMENT_BROWSE_TABS[index] ?? 'live';
      settleTab(tab);
    },
    [pageWidth, pageWidthSV, settleTab],
  );

  // Snap once when the pager width is known — never re-drive from activeTab.
  useEffect(() => {
    if (pageWidth <= 0) {
      return;
    }
    const index = TOURNAMENT_BROWSE_TABS.indexOf(activeTab);
    pagerRef.current?.scrollTo({ x: index * pageWidth, animated: false });
    pagerProgress.value = index;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- width-only snap
  }, [pageWidth]);

  const searchCollapseStyle = useAnimatedStyle(() => {
    const h = searchHeightSV.value;
    if (h <= 0) {
      return {};
    }
    const y = interpolate(listScrollY.value, [0, h], [0, h], Extrapolation.CLAMP);
    return {
      height: h - y,
      overflow: 'hidden' as const,
    };
  });

  const searchInnerStyle = useAnimatedStyle(() => {
    const h = searchHeightSV.value;
    if (h <= 0) {
      return { transform: [{ translateY: 0 }] };
    }
    const y = interpolate(listScrollY.value, [0, h], [0, -h], Extrapolation.CLAMP);
    return { transform: [{ translateY: y }] };
  });

  const tabChromeStyle = useAnimatedStyle(() => {
    const stuck =
      searchHeightSV.value > 0 && listScrollY.value >= searchHeightSV.value - 4;
    return {
      backgroundColor: stuck ? STICKY_BG : 'transparent',
      shadowOpacity: stuck ? 0.12 : 0,
      elevation: stuck ? 4 : 0,
    };
  });

  const searchRow = (
    <View className="flex-row items-center gap-3">
      <View className="min-w-0 flex-1">
        <TextInput
          placeholder="Search tournaments…"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          containerClassName="mb-0"
          rightAccessory={
            <Pressable
              onPress={openFiltersSheet}
              accessibilityRole="button"
              accessibilityLabel={
                activeFilterCount > 0
                  ? `Filters, ${activeFilterCount} active`
                  : 'Show tournament filters'
              }
              hitSlop={8}
              className="h-9 w-9 items-center justify-center active:opacity-70"
            >
              <MaterialIcons
                name="filter-list"
                size={22}
                color={hasAppliedFilters ? FIELD_ORANGE : FIELD_MUTED}
              />
              {activeFilterCount > 0 ? (
                <View style={styles.filterBadge}>
                  <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
                </View>
              ) : null}
            </Pressable>
          }
        />
      </View>
      {allowCreate ? (
        <CircularAddButton
          shape="square"
          accessibilityLabel="Add tournament"
          onPress={onCreate}
        />
      ) : null}
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScreenHeader
        showBack={false}
        title="Tournaments"
        titlePlacement="inline"
        className="pt-3 pb-3"
      />
      <KeyboardAwareFormContainer>
        <View className="flex-1" onLayout={handlePagerLayout}>
          <Animated.View style={searchCollapseStyle}>
            <Animated.View style={searchInnerStyle}>
              <View onLayout={handleSearchLayout} className="z-10 bg-background px-4">
                {searchRow}
              </View>
            </Animated.View>
          </Animated.View>

          {activeFilterChips.length > 0 ? (
            <View className="bg-background px-4 pb-2 pt-3">
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.activeChipRow}
              >
                {activeFilterChips.map((chip) => (
                  <Pressable
                    key={chip.key}
                    onPress={() => removeFilter(chip.key)}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${chip.label} filter`}
                    style={styles.activeChip}
                  >
                    <Text style={styles.activeChipLabel}>{chip.label}</Text>
                    <Text style={styles.activeChipX}>✕</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          <Animated.View style={[styles.tabChrome, tabChromeStyle]}>
            <TournamentBrowseTabBar
              activeTab={activeTab}
              counts={counts}
              pagerProgress={pagerProgress}
              onTabPress={goToTab}
            />
          </Animated.View>

          {pageWidth > 0 ? (
            <Animated.ScrollView
              ref={pagerRef}
              horizontal
              pagingEnabled
              bounces={false}
              decelerationRate="fast"
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={styles.pager}
              onScroll={onPagerScroll}
              onMomentumScrollEnd={onPagerMomentumEnd}
              scrollEventThrottle={16}
            >
              {TOURNAMENT_BROWSE_TABS.map((tab, tabIndex) => (
                <TournamentBrowseTabPage
                  key={tab}
                  tab={tab}
                  tabIndex={tabIndex}
                  pageWidth={pageWidth}
                  data={tabData[tab]}
                  visited={visited[tab]}
                  loading={loading}
                  refreshing={refreshing}
                  error={error}
                  hardwareTexture={pagerDragging}
                  hasSearchQuery={hasSearchQuery}
                  hasAppliedFilters={hasAppliedFilters}
                  searchQuery={searchQuery}
                  counts={counts}
                  allowCreate={allowCreate}
                  user={user}
                  router={router}
                  activeIndexSV={activeIndexSV}
                  listScrollY={listScrollY}
                  onRefresh={onRefresh}
                  onRetry={onRetry}
                  onGoToTab={goToTab}
                  onCreate={onCreate}
                  recordOffset={recordOffset}
                />
              ))}
            </Animated.ScrollView>
          ) : null}
        </View>
      </KeyboardAwareFormContainer>

      <TournamentFiltersSheet
        ref={filtersSheetRef}
        appliedFilters={appliedFilters}
        onApply={handleApplyFilters}
        provinces={provinces}
        centers={centers}
        years={years}
        entries={entries}
        searchQuery={searchQuery}
        showProvinceFilter={isAdmin}
        geoLoading={geoLoading}
        geoError={geoError}
        onRetryGeo={() => void loadGeography()}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
  activeChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 8,
  },
  activeChip: {
    height: 32,
    borderRadius: radius,
    backgroundColor: '#DFF6F6',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  activeChipLabel: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 13,
    color: '#00858A',
  },
  activeChipX: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 12,
    color: '#00858A',
  },
  tabChrome: {
    paddingTop: TAB_GAP,
    paddingBottom: TAB_GAP,
    zIndex: 2,
    shadowColor: '#01406D',
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 6,
  },
  pager: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: LIST_H_PAD,
    paddingBottom: 32,
  },
  listContentEmpty: {
    flexGrow: 1,
  },
  cardWrap: {
    marginBottom: CARD_GAP,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingTop: 48,
    paddingHorizontal: 24,
  },
  emptyIcon: {
    fontSize: 36,
    marginBottom: 12,
  },
  emptyTitle: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 16,
    lineHeight: 22,
    color: '#01406D',
    textAlign: 'center',
  },
  emptyMessage: {
    marginTop: 8,
    fontFamily: 'Montserrat_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: '#4F7393',
    textAlign: 'center',
  },
  emptyHint: {
    marginTop: 10,
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 14,
    lineHeight: 20,
    color: '#01B4BA',
    textAlign: 'center',
  },
  skeletonCard: {
    borderRadius: radius,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCEBEE',
    overflow: 'hidden',
  },
  skeletonBanner: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#E2EBF2',
  },
  skeletonBody: {
    gap: 10,
    padding: 16,
  },
  skeletonLineWide: {
    height: 14,
    width: '70%',
    borderRadius: 7,
    backgroundColor: '#E2EBF2',
  },
  skeletonLineNarrow: {
    height: 12,
    width: '45%',
    borderRadius: 6,
    backgroundColor: '#E2EBF2',
  },
});
